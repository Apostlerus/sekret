// Сундук прототипа шага 0: одна база Autobase, записи «название, логин, пароль, свои поля» с версиями.
//
// Здесь нет ни ролей, ни проверки, кто входит: любое устройство с приглашением входит само (режим optimistic).
// Это только для проверки связки Tauri + Bare + Autobase. В первой версии вход подтверждает пригласивший (ТЗ).
//
// Приглашение — строка: ключ базы и ключ шифрования базы, по 64 знака hex.
//
// Ключ шифрования на диске открытым не лежит: Autobase хранит его зашифрованным ключом из пин-кода
// (blind, core/pin.js). В state.json только ключ базы и признак входа. У сундуков до пин-кода ключ шифрования
// лежал в state.json и открытым в хранилище: при первом открытии с blind Autobase шифрует его сам,
// а ключ из state.json убирается.
//
// Тот же класс держит и личную базу человека (network: false): её видят только его устройства,
// в сеть команды она не выходит и при отзыве в команде не меняется. В прототипе устройство одно,
// связку своих устройств для личной базы делает первая версия.
//
// Записи в базе:
//   { type: 'init', name }                         создатель базы — админ
//   { type: 'join' }                               вход до ролей (до 0.0.11): принимался сам; после roles.on не действует
//   { type: 'roles.on' }                           админ включает роли в сундуке до 0.0.11
//   { type: 'member.invite', id, publicKey, role, expires }   одноразовое приглашение (blind-pairing) с ролью
//   { type: 'member.add', key, invite, name }      пригласивший пустил устройство по приглашению
//   { type: 'member.role', key, role }             админ меняет роль; новый помощник сменяет прежнего
//   { type: 'member.name', name }                  своё имя: «Мария, ноутбук»
//   { type: 'entry.put', id, title, site, login, password, note, fields }   title — у записей до 0.1.0, новые его не задают
//   { type: 'entry.trash', id, at }                в корзину (at — часы того, кто удалил)
//   { type: 'entry.restore', id }                  из корзины обратно
//   { type: 'entry.purge', id }                    навсегда: из вида базы; в журнале остаётся зашифрованным до переезда
// Вид базы:
//   device/<журнал>   {}                               принятое устройство (писатель Autobase)
//   member/<журнал>   { role, name, by }               роль: admin, helper, member, viewer; у устройств до ролей записи нет
//   invite/<id>       { publicKey, role, expires, by, used }
//   meta/roles        {}                               роли включены: вход только по приглашению с подтверждением
//   entry/<id>        { id, title, site, login, password, note, fields, version, by, trashed }
// trashed — { at, by }, пока запись в корзине; правка записи в корзине её не возвращает, возвращает только restore
// fields — свои поля записи сверх логина и пароля: [{ name, value, secret }], например токен API.
// secret — показывать ли точками. У записей до полей fields нет: читается как []
const fs = require('fs')
const path = require('path')
const Corestore = require('corestore')
const Hyperswarm = require('hyperswarm')
const Wakeup = require('protomux-wakeup')
const crypto = require('hypercore-crypto')
const b4a = require('b4a')
const Autobase = require('autobase')
const BlindPairing = require('blind-pairing')
const z32 = require('z32')
const { openBase } = require('./base')

const hex = (buf) => b4a.toString(buf, 'hex')

// Свои поля записи: не больше 32, имя до 64 знаков, значение до 10 000; пустые (без имени и значения) отбрасываются
const MAX_FIELDS = 32
function cleanFields(fields) {
  if (!Array.isArray(fields)) return []
  return fields
    .slice(0, MAX_FIELDS)
    .map((f) => ({
      name: String((f && f.name) || '').slice(0, 64),
      value: String((f && f.value) || '').slice(0, 10000),
      secret: !(f && f.secret === false)
    }))
    .filter((f) => f.name || f.value)
}
const unhex = (str) => b4a.from(str, 'hex')
const isKey = (str) => typeof str === 'string' && /^[0-9a-f]{64}$/.test(str)
const cleanName = (name) =>
  String(name || '')
    .trim()
    .slice(0, 64)

// Роли. Права проверяет каждый компьютер сам в apply: действие без права у всех одинаково не применяется
const ROLES = ['admin', 'helper', 'member', 'viewer']
const can = {
  write: (role) => role === 'admin' || role === 'helper' || role === 'member',
  invite: (role) => role === 'admin' || role === 'helper',
  admin: (role) => role === 'admin'
}

// Роль журнала. Устройства, вошедшие до ролей, — участники, создатель сундука — админ
async function roleOf(view, writer) {
  const member = await view.get('member/' + writer)
  if (member !== null) return member.value.role
  if ((await view.get('device/' + writer)) === null) return null
  const init = await view.get('meta/init')
  return init !== null && init.value.by === writer ? 'admin' : 'member'
}

const INVITE_TTL = 24 * 60 * 60 * 1000

async function apply(nodes, view, host) {
  for (const node of nodes) {
    const op = node.value
    if (!op || typeof op.type !== 'string') continue
    const writer = hex(node.from.key)

    if (op.type === 'init') {
      if ((await view.get('meta/init')) !== null) continue
      await view.put('meta/init', { by: writer })
      await view.put('meta/roles', {})
      await view.put('device/' + writer, {})
      await view.put('member/' + writer, { role: 'admin', name: cleanName(op.name), by: writer })
      continue
    }

    if (op.type === 'join') {
      if ((await view.get('meta/roles')) !== null) continue
      if ((await view.get('device/' + writer)) !== null) continue
      await host.addWriter(node.from.key, { indexer: true })
      await view.put('device/' + writer, {})
      continue
    }

    const role = await roleOf(view, writer)
    if (role === null) continue

    if (op.type === 'roles.on') {
      if (can.admin(role)) await view.put('meta/roles', {})
      continue
    }

    if (op.type === 'member.name') {
      const me = await view.get('member/' + writer)
      await view.put('member/' + writer, { ...(me ? me.value : { role, by: writer }), name: cleanName(op.name) })
      continue
    }

    if (op.type === 'member.invite') {
      if (!can.invite(role) || !isKey(op.id) || !isKey(op.publicKey)) continue
      if (!['helper', 'member', 'viewer'].includes(op.role) || (op.role === 'helper' && !can.admin(role))) continue
      if ((await view.get('invite/' + op.id)) !== null) continue
      await view.put('invite/' + op.id, { publicKey: op.publicKey, role: op.role, expires: Number(op.expires) || 0, by: writer, used: null })
      continue
    }

    if (op.type === 'member.add') {
      if (!can.invite(role) || !isKey(op.key) || !isKey(op.invite)) continue
      const invite = await view.get('invite/' + op.invite)
      if (invite === null || invite.value.used !== null) continue
      if ((await view.get('device/' + op.key)) !== null) continue
      // Помощника пускает только админ
      if (invite.value.role === 'helper' && !can.admin(role)) continue
      await host.addWriter(unhex(op.key), { indexer: invite.value.role === 'helper' })
      await view.put('device/' + op.key, {})
      if (invite.value.role === 'helper') await demoteHelpers(view)
      await view.put('member/' + op.key, { role: invite.value.role, name: cleanName(op.name), by: writer })
      await view.put('invite/' + op.invite, { ...invite.value, used: op.key })
      continue
    }

    if (op.type === 'member.role') {
      if (!can.admin(role) || !isKey(op.key) || op.key === writer || !['helper', 'member', 'viewer'].includes(op.role)) continue
      const target = await roleOf(view, op.key)
      if (target === null || target === 'admin') continue
      const prev = await view.get('member/' + op.key)
      if (op.role === 'helper') await demoteHelpers(view)
      await view.put('member/' + op.key, { ...(prev ? prev.value : { name: '', by: writer }), role: op.role })
      continue
    }

    if (op.type === 'entry.put') {
      if (!can.write(role)) continue
      if (typeof op.id !== 'string' || op.id.length > 64) continue
      const prev = await view.get('entry/' + op.id)
      await view.put('entry/' + op.id, {
        id: op.id,
        title: String(op.title || ''),
        site: String(op.site || ''),
        login: String(op.login || ''),
        password: String(op.password || ''),
        note: String(op.note || '').slice(0, 10000),
        fields: cleanFields(op.fields),
        version: prev === null ? 1 : prev.value.version + 1,
        by: writer.slice(0, 8),
        trashed: prev === null ? null : prev.value.trashed || null
      })
      continue
    }

    if (op.type === 'entry.trash' || op.type === 'entry.restore' || op.type === 'entry.purge') {
      if (!can.write(role) || typeof op.id !== 'string') continue
      if (op.type === 'entry.purge' && !can.admin(role)) continue
      const prev = await view.get('entry/' + op.id)
      if (prev === null) continue
      if (op.type === 'entry.purge') {
        await view.del('entry/' + op.id)
        continue
      }
      const trashed = op.type === 'entry.trash' ? { at: Number(op.at) || 0, by: writer.slice(0, 8) } : null
      await view.put('entry/' + op.id, { ...prev.value, trashed, version: prev.value.version + 1, by: writer.slice(0, 8) })
    }
  }
}

// Помощник один: новый помощник сменяет прежнего, тот становится участником
async function demoteHelpers(view) {
  for await (const { key, value } of view.createReadStream({ gt: 'member/', lt: 'member0' })) {
    if (value.role === 'helper') await view.put(key, { ...value, role: 'member' })
  }
}

// Код приглашения: z32 от приглашения blind-pairing. Старое приглашение (адрес и ключ сундука, 128 знаков) больше не принимаем
function parseInvite(code) {
  const text = String(code || '').trim()
  if (/^[0-9a-f]{128}$/.test(text)) throw new Error('Это приглашение старого вида: попросите у пригласившего новое')
  let buf
  try {
    buf = z32.decode(text)
    BlindPairing.decodeInvite(buf)
  } catch {
    throw new Error('Приглашение не похоже на приглашение')
  }
  return buf
}

const REJECTED = {
  PAIRING_REJECTED: 'Вас не пустили в сундук',
  INVITE_USED: 'По этому приглашению уже вошли: попросите новое',
  INVITE_EXPIRED: 'Приглашение устарело: попросите новое'
}

class Vault {
  // dir — папка данных этого устройства; onchange(event, data) — события для окна
  constructor(dir, onchange = () => {}, { network = true } = {}) {
    this.dir = dir
    this.network = network
    this.onchange = onchange
    this.store = null
    this.swarm = null
    this.wakeup = null
    this.pairing = null
    this.candidate = null
    this.base = null
    this.state = null
    this.blind = null
    this.role = null
    // Заявки на вход, пришедшие на это устройство: ключ журнала → { name, role, invite, resolve, denied }
    this.requests = new Map()
    // Кому на этом устройстве отказали: повторная заявка того же журнала получает отказ сразу
    this.refused = new Set()
    this.rejected = null
  }

  get stateFile() {
    return path.join(this.dir, 'state.json')
  }

  readState() {
    try {
      return JSON.parse(fs.readFileSync(this.stateFile, 'utf8'))
    } catch {
      return null
    }
  }

  writeState() {
    fs.writeFileSync(this.stateFile, JSON.stringify(this.state))
  }

  exists() {
    return this.readState() !== null
  }

  // invite — код приглашения, если сундука на устройстве ещё нет и нужно войти в чужой; name — «Мария, ноутбук».
  // blind — шифрование ключа сундука ключом из пин-кода (Pin.blind).
  // По приглашению сундук открывается не сразу: устройство ждёт, пока его пустят (info().waiting)
  async open(invite = null, { blind, name = '' } = {}) {
    if (this.base !== null || this.candidate !== null) return this.info()
    fs.mkdirSync(this.dir, { recursive: true })
    this.blind = blind

    let state = this.readState()
    let fresh = false
    let encryptionKey = null
    if (state === null) {
      if (invite) {
        parseInvite(invite)
        state = { key: null, joined: false, pending: { invite: String(invite).trim(), name: cleanName(name) } }
      } else {
        state = { key: null, joined: true, name: cleanName(name) }
        encryptionKey = hex(crypto.randomBytes(32))
        fresh = true
      }
    } else if (state.encryptionKey) {
      // Сундук до пин-кода: ключ отдаём Autobase один раз, он перешифрует его сам
      encryptionKey = state.encryptionKey
    }
    this.state = state
    this.store = new Corestore(path.join(this.dir, 'store'))

    if (state.pending) {
      this.writeState()
      await this.startPairing()
      return this.info()
    }
    await this.openBase(encryptionKey, fresh)
    return this.info()
  }

  startNetwork() {
    if (!this.network || this.swarm) return
    this.wakeup = new Wakeup()
    this.swarm = new Hyperswarm()
    this.swarm.on('connection', (conn) => {
      // Репликации мало: о журнале вошедшего устройства другая сторона узнаёт по протоколу пробуждения.
      // Без этого вход до создателя сундука не доходит (то же в Kot, core/messenger.js)
      const stream = this.store.replicate(conn)
      this.wakeup.addStream(stream)
      this.onchange('peers', this.swarm.connections.size)
      conn.on('close', () => this.onchange('peers', this.swarm.connections.size))
      conn.on('error', () => {})
    })
    this.pairing = new BlindPairing(this.swarm, { poll: 5000 })
  }

  // Новичок: по коду находит в сети участников сундука и ждёт ответа. Ключ сундука приходит только после «Пустить»
  async startPairing() {
    if (!this.network) throw new Error('Вход по приглашению без сети невозможен')
    this.startNetwork()
    const localKey = await Autobase.getLocalKey(this.store)
    const userData = b4a.from(JSON.stringify({ key: hex(localKey), name: this.state.pending.name }))
    this.rejected = null
    this.candidate = this.pairing.addCandidate({
      invite: parseInvite(this.state.pending.invite),
      userData,
      onadd: async (result) => {
        this.candidate = null
        this.state = { key: hex(result.key), joined: false }
        this.writeState()
        await this.openBase(hex(result.encryptionKey), false)
        this.onchange('update', this.info())
      }
    })
    this.candidate.request.on('rejected', (err) => {
      this.rejected = REJECTED[err && err.code] || 'Вход не удался: ' + ((err && err.message) || err)
      this.onchange('update', this.info())
    })
  }

  async openBase(encryptionKey, fresh) {
    const state = this.state
    this.startNetwork()
    this.base = await openBase(this.store, {
      key: state.key ? unhex(state.key) : null,
      encryptionKey: encryptionKey ? unhex(encryptionKey) : null,
      blindEncryption: this.blind,
      wakeup: this.wakeup,
      apply
    })
    const migrated = !!state.encryptionKey
    this.state = { key: hex(this.base.key), joined: state.joined }
    this.writeState()
    // Сундук до пин-кода: открытый ключ ещё лежит в старых файлах базы. Уплотняем её сразу, чтобы их не осталось
    if (migrated) await this.store.storage.compact({ reclaim: true })

    if (fresh) await this.base.append({ type: 'init', name: state.name || '' })
    await this.refreshRole()
    // Сундук до ролей: админ включает их, и вход по старому приглашению закрывается
    if (this.role === 'admin' && (await this.base.view.get('meta/roles')) === null) await this.base.append({ type: 'roles.on' })

    this.base.on('update', async () => {
      if (!this.state.joined && this.base.writable) {
        this.state.joined = true
        this.writeState()
      }
      await this.refreshRole()
      this.settleRequests().catch(() => {})
      this.onchange('update', this.info())
    })

    if (!this.network) return
    this.pairing.addMember({ discoveryKey: crypto.discoveryKey(this.base.key), onadd: (request) => this.onRequest(request) })
    this.swarm.join(this.base.discoveryKey)
  }

  async refreshRole() {
    if (!this.base) return
    this.role = await roleOf(this.base.view, hex(this.base.local.key))
  }

  // Заявка новичка пришла на это устройство. Если его уже пустили (здесь или на другом устройстве) — отдаём ключ.
  // Иначе ждём «Пустить» или «Отказать»; заявку видят админ и помощник, остальные устройства только передают ответ
  async onRequest(request) {
    await this.base.update()
    const invite = await this.base.view.get('invite/' + hex(request.inviteId))
    if (invite === null) return
    let data
    try {
      request.open(unhex(invite.value.publicKey))
      data = JSON.parse(b4a.toString(request.userData))
    } catch {
      return
    }
    if (!isKey(data.key)) return
    if (this.refused.has(data.key)) return request.deny({ status: 1 })
    const confirm = () => request.confirm({ key: this.base.key, encryptionKey: this.base.encryptionKey })
    if ((await this.base.view.get('member/' + data.key)) !== null && invite.value.used === data.key) return confirm()
    if (invite.value.used !== null) return request.deny({ status: 2 })
    if (invite.value.expires && invite.value.expires < Date.now()) return request.deny({ status: 3 })

    let pending = this.requests.get(data.key)
    if (!pending) {
      pending = { key: data.key, name: cleanName(data.name), role: invite.value.role, invite: hex(request.inviteId), denied: false, waiters: [] }
      this.requests.set(data.key, pending)
      this.onchange('requests', this.requestList())
    }
    // Заявка висит, пока её не решат; через 15 минут новичок спросит снова
    await new Promise((resolve) => {
      pending.waiters.push(resolve)
      setTimeout(resolve, 15 * 60 * 1000)
    })
    if (pending.denied) return request.deny({ status: 1 })
    const member = await this.base.view.get('member/' + data.key)
    if (member !== null) return confirm()
  }

  // После обновления базы: заявки, по которым уже пустили, отпускаем — ответ уйдёт новичку
  async settleRequests() {
    for (const [key, pending] of this.requests) {
      if ((await this.base.view.get('member/' + key)) === null && !pending.denied) continue
      this.requests.delete(key)
      for (const resolve of pending.waiters) resolve()
      this.onchange('requests', this.requestList())
    }
  }

  requestList() {
    if (!can.invite(this.role)) return []
    return [...this.requests.values()].filter((r) => !r.denied).map(({ key, name, role }) => ({ key, name, role }))
  }

  async invite(role) {
    await this.base.update()
    await this.refreshRole()
    if (!can.invite(this.role)) throw new Error('Приглашать могут админ и помощник')
    if (!['helper', 'member', 'viewer'].includes(role)) throw new Error('Нет такой роли')
    if (role === 'helper' && !can.admin(this.role)) throw new Error('Помощника приглашает только админ')
    const expires = Date.now() + INVITE_TTL
    const { id, invite, publicKey } = BlindPairing.createInvite(this.base.key, { expires })
    await this.base.append({ type: 'member.invite', id: hex(id), publicKey: hex(publicKey), role, expires })
    await this.base.update()
    return { code: z32.encode(invite), role, expires }
  }

  async admit(key) {
    const pending = this.requests.get(key)
    if (!pending) throw new Error('Заявки уже нет: новичок отменил вход или её решили на другом устройстве')
    if (!can.invite(this.role)) throw new Error('Пускать могут админ и помощник')
    await this.base.append({ type: 'member.add', key, invite: pending.invite, name: pending.name })
    await this.base.update()
    if ((await this.base.view.get('member/' + key)) === null) throw new Error('Не получилось: приглашение уже использовано')
    await this.settleRequests()
    return true
  }

  async refuse(key) {
    const pending = this.requests.get(key)
    if (!pending) return true
    pending.denied = true
    this.refused.add(key)
    await this.settleRequests()
    return true
  }

  async setRole(key, role) {
    if (!can.admin(this.role)) throw new Error('Роли меняет админ')
    await this.base.append({ type: 'member.role', key, role })
    await this.base.update()
    if ((await roleOf(this.base.view, key)) !== role) throw new Error('Роль не поменялась')
    return true
  }

  async setName(name) {
    await this.base.append({ type: 'member.name', name: cleanName(name) })
    await this.base.update()
    return true
  }

  // Участники: принятые устройства с ролями. Устройства до ролей без имени — «участник», создатель — «админ»
  async members() {
    await this.base.update()
    const me = hex(this.base.local.key)
    const out = []
    for await (const { key } of this.base.view.createReadStream({ gt: 'device/', lt: 'device0' })) {
      const id = key.slice('device/'.length)
      const member = await this.base.view.get('member/' + id)
      out.push({ key: id, role: await roleOf(this.base.view, id), name: member ? member.value.name : '', me: id === me })
    }
    const order = (m) => ROLES.indexOf(m.role)
    return out.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name))
  }

  // Принято ли устройство: в виде базы есть его запись device/<журнал>. Признак base.writable для этого
  // не годится: в режиме optimistic он верен уже для записи «вхожу», которую ещё никто не принял
  async accepted() {
    if (!this.base) return false
    await this.base.update()
    return (await this.base.view.get('device/' + hex(this.base.local.key))) !== null
  }

  info() {
    const peers = this.swarm ? this.swarm.connections.size : 0
    if (!this.base)
      return {
        waiting: true,
        name: this.state ? (this.state.pending || {}).name || '' : '',
        rejected: this.rejected,
        writable: false,
        role: null,
        peers,
        length: 0
      }
    return { waiting: false, writable: this.base.writable, role: this.role, peers, length: this.base.length }
  }

  async put({ id = null, title = '', site = '', login, password, note = '', fields = [] }) {
    await this.needWrite()
    const entryId = id || hex(crypto.randomBytes(8))
    await this.base.append({ type: 'entry.put', id: entryId, title, site, login, password, note, fields: cleanFields(fields) })
    await this.base.update()
    return entryId
  }

  async needWrite() {
    if (!this.base) throw new Error('Вас ещё не пустили в сундук')
    if (!(await this.accepted())) throw new Error('Устройство ещё не принято в сундук')
    await this.refreshRole()
    if (!can.write(this.role)) throw new Error('У вас только просмотр: менять записи нельзя')
  }

  // В корзину, из корзины, навсегда (навсегда — только админ)
  async mark(type, id) {
    await this.needWrite()
    if (type === 'entry.purge' && !can.admin(this.role)) throw new Error('Навсегда удаляет только админ')
    if (typeof id !== 'string' || !id) throw new Error('Нет записи')
    await this.base.append(type === 'entry.trash' ? { type, id, at: Date.now() } : { type, id })
    await this.base.update()
    return true
  }

  async list() {
    if (!this.base) return []
    await this.base.update()
    const out = []
    for await (const { value } of this.base.view.createReadStream({ gt: 'entry/', lt: 'entry0' }))
      out.push({ ...value, note: value.note || '', fields: value.fields || [], trashed: value.trashed || null })
    return out
  }

  async close() {
    for (const pending of this.requests.values()) for (const resolve of pending.waiters) resolve()
    this.requests.clear()
    if (this.pairing) await this.pairing.close().catch(() => {})
    if (this.swarm) await this.swarm.destroy()
    if (this.wakeup) this.wakeup.destroy()
    if (this.base) await this.base.close()
    if (this.store) await this.store.close()
    // После close тот же объект можно открыть снова (после «Забыли пин-код» — уже новый сундук)
    this.swarm = this.wakeup = this.pairing = this.candidate = this.base = this.store = this.state = null
    this.role = null
  }
}

module.exports = Vault
module.exports.parseInvite = parseInvite
