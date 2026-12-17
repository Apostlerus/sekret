// Сундук прототипа шага 0: одна база Autobase, записи «название, логин, пароль, свои поля» с версиями.
//
// Здесь нет ни ролей, ни проверки, кто входит: любое устройство с приглашением входит само (режим optimistic).
// Это только для проверки связки Tauri + Bare + Autobase. В первой версии вход подтверждает пригласивший (ТЗ).
//
// Приглашение — строка: ключ базы и ключ шифрования базы, по 64 знака hex.
//
// Тот же класс держит и личную базу человека (network: false): её видят только его устройства,
// в сеть команды она не выходит и при отзыве в команде не меняется. В прототипе устройство одно,
// связку своих устройств для личной базы делает первая версия.
//
// Записи в базе:
//   { type: 'init' }                               создатель базы
//   { type: 'join' }                               устройство входит
//   { type: 'entry.put', id, title, site, login, password, fields }
// Вид базы:
//   device/<журнал>   {}
//   entry/<id>        { id, title, site, login, password, fields, version, by }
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
        fields: cleanFields(op.fields),
        version: prev === null ? 1 : prev.value.version + 1,
        by: writer.slice(0, 8)
      })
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

  // invite — строка приглашения, если сундука на устройстве ещё нет и нужно войти в чужой
  async open(invite = null) {
    if (this.base !== null) return this.info()
    fs.mkdirSync(this.dir, { recursive: true })

    let state = this.readState()
    let fresh = false
    if (state === null) {
      if (invite) {
        if (!/^[0-9a-f]{128}$/.test(invite)) throw new Error('Приглашение не похоже на приглашение')
        state = { key: invite.slice(0, 64), encryptionKey: invite.slice(64), joined: false }
      } else {
        state = { key: null, encryptionKey: hex(crypto.randomBytes(32)), joined: true }
        fresh = true
      }
    }

    this.store = new Corestore(path.join(this.dir, 'store'))
    this.wakeup = new Wakeup()
    this.base = await openBase(this.store, {
      key: state.key ? unhex(state.key) : null,
      encryptionKey: unhex(state.encryptionKey),
      wakeup: this.wakeup,
      apply
    })
    state.key = hex(this.base.key)
    this.state = state
    fs.writeFileSync(this.stateFile, JSON.stringify(state))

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
      invite: this.state.key + this.state.encryptionKey,
      writable: this.base.writable,
      peers: this.swarm ? this.swarm.connections.size : 0,
      length: this.base.length
    }
  }

  async put({ id = null, title, site = '', login, password, fields = [] }) {
    if (!(await this.accepted())) throw new Error('Устройство ещё не принято в сундук')
    const entryId = id || hex(crypto.randomBytes(8))
    await this.base.append({ type: 'entry.put', id: entryId, title, site, login, password, fields: cleanFields(fields) })
    await this.base.update()
    return entryId
  }

  async list() {
    await this.base.update()
    const out = []
    for await (const { value } of this.base.view.createReadStream({ gt: 'entry/', lt: 'entry0' })) out.push({ ...value, fields: value.fields || [] })
    return out
  }

  async close() {
    if (this.swarm) await this.swarm.destroy()
    if (this.wakeup) this.wakeup.destroy()
    if (this.base) await this.base.close()
    if (this.store) await this.store.close()
  }
}

module.exports = Vault
