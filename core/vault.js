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
//   { type: 'init' }                               создатель базы
//   { type: 'join' }                               устройство входит
//   { type: 'entry.put', id, title, site, login, password, note, fields }   title — у записей до 0.1.0, новые его не задают
//   { type: 'entry.trash', id, at }                в корзину (at — часы того, кто удалил)
//   { type: 'entry.restore', id }                  из корзины обратно
//   { type: 'entry.purge', id }                    навсегда: из вида базы; в журнале остаётся зашифрованным до переезда
// Вид базы:
//   device/<журнал>   {}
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

async function apply(nodes, view, host) {
  for (const node of nodes) {
    const op = node.value
    if (!op || typeof op.type !== 'string') continue
    const writer = hex(node.from.key)

    if (op.type === 'init') {
      if ((await view.get('meta/init')) !== null) continue
      await view.put('meta/init', { by: writer })
      await view.put('device/' + writer, {})
      continue
    }

    if (op.type === 'join') {
      if ((await view.get('device/' + writer)) !== null) continue
      await host.addWriter(node.from.key, { indexer: true })
      await view.put('device/' + writer, {})
      continue
    }

    if ((await view.get('device/' + writer)) === null) continue

    if (op.type === 'entry.put') {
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
      if (typeof op.id !== 'string') continue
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

class Vault {
  // dir — папка данных этого устройства; onchange(event, data) — события для окна
  constructor(dir, onchange = () => {}, { network = true } = {}) {
    this.dir = dir
    this.network = network
    this.onchange = onchange
    this.store = null
    this.swarm = null
    this.base = null
    this.state = null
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

  exists() {
    return this.readState() !== null
  }

  // invite — строка приглашения, если сундука на устройстве ещё нет и нужно войти в чужой.
  // blind — шифрование ключа сундука ключом из пин-кода (Pin.blind)
  async open(invite = null, { blind }) {
    if (this.base !== null) return this.info()
    fs.mkdirSync(this.dir, { recursive: true })

    let state = this.readState()
    let fresh = false
    let encryptionKey = null
    if (state === null) {
      if (invite) {
        if (!/^[0-9a-f]{128}$/.test(invite)) throw new Error('Приглашение не похоже на приглашение')
        state = { key: invite.slice(0, 64), joined: false }
        encryptionKey = invite.slice(64)
      } else {
        state = { key: null, joined: true }
        encryptionKey = hex(crypto.randomBytes(32))
        fresh = true
      }
    } else if (state.encryptionKey) {
      // Сундук до пин-кода: ключ отдаём Autobase один раз, он перешифрует его сам
      encryptionKey = state.encryptionKey
    }

    this.store = new Corestore(path.join(this.dir, 'store'))
    this.wakeup = new Wakeup()
    this.base = await openBase(this.store, {
      key: state.key ? unhex(state.key) : null,
      encryptionKey: encryptionKey ? unhex(encryptionKey) : null,
      blindEncryption: blind,
      wakeup: this.wakeup,
      apply
    })
    const migrated = !!state.encryptionKey
    state = { key: hex(this.base.key), joined: state.joined }
    this.state = state
    fs.writeFileSync(this.stateFile, JSON.stringify(state))
    // Сундук до пин-кода: открытый ключ ещё лежит в старых файлах базы. Уплотняем её сразу, чтобы их не осталось
    if (migrated) await this.store.storage.compact({ reclaim: true })

    if (fresh) await this.base.append({ type: 'init' })
    else if (!state.joined && !this.base.writable) {
      await this.base.append({ type: 'join' }, { optimistic: true })
    }

    this.base.on('update', () => {
      if (!this.state.joined && this.base.writable) {
        this.state.joined = true
        fs.writeFileSync(this.stateFile, JSON.stringify(this.state))
      }
      this.onchange('update', this.info())
    })

    if (!this.network) return this.info()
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
    this.swarm.join(this.base.discoveryKey)
    return this.info()
  }

  // Принято ли устройство: в виде базы есть его запись device/<журнал>. Признак base.writable для этого
  // не годится: в режиме optimistic он верен уже для записи «вхожу», которую ещё никто не принял
  async accepted() {
    await this.base.update()
    return (await this.base.view.get('device/' + hex(this.base.local.key))) !== null
  }

  info() {
    return {
      invite: this.state.key + hex(this.base.encryptionKey),
      writable: this.base.writable,
      peers: this.swarm ? this.swarm.connections.size : 0,
      length: this.base.length
    }
  }

  async put({ id = null, title = '', site = '', login, password, note = '', fields = [] }) {
    if (!(await this.accepted())) throw new Error('Устройство ещё не принято в сундук')
    const entryId = id || hex(crypto.randomBytes(8))
    await this.base.append({ type: 'entry.put', id: entryId, title, site, login, password, note, fields: cleanFields(fields) })
    await this.base.update()
    return entryId
  }

  // В корзину, из корзины, навсегда. Кто может «навсегда» в общем сундуке — решают роли (core/main.js)
  async mark(type, id) {
    if (!(await this.accepted())) throw new Error('Устройство ещё не принято в сундук')
    if (typeof id !== 'string' || !id) throw new Error('Нет записи')
    await this.base.append(type === 'entry.trash' ? { type, id, at: Date.now() } : { type, id })
    await this.base.update()
    return true
  }

  async list() {
    await this.base.update()
    const out = []
    for await (const { value } of this.base.view.createReadStream({ gt: 'entry/', lt: 'entry0' })) out.push({ ...value, note: value.note || '', fields: value.fields || [], trashed: value.trashed || null })
    return out
  }

  async close() {
    if (this.swarm) await this.swarm.destroy()
    if (this.wakeup) this.wakeup.destroy()
    if (this.base) await this.base.close()
    if (this.store) await this.store.close()
    // После close тот же объект можно открыть снова (после «Забыли пин-код» — уже новый сундук)
    this.swarm = this.wakeup = this.base = this.store = this.state = null
  }
}

module.exports = Vault
