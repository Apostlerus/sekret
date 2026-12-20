// Свои устройства: личная база человека и связка его компьютеров.
//
// Личная база живёт в своей папке рядом с общим сундуком. Какая папка нынешняя, говорит own.json: { dir, next }.
// Код своего устройства («my-» и приглашение в личную базу) вводят в двух местах:
//   1. При первом запуске. Личная база приходит с другого компьютера, за ней — общий сундук (см. sync).
//   2. В настройках компьютера, где Секретница уже есть (join). Личная база другого компьютера открывается рядом, в папке
//      next; когда пустят, сюда переносятся здешние личные записи, и next становится нынешней. Общий сундук не меняется.
// Старая папка стирается только после того, как own.json указывает на новую: обрыв в любом месте записей не теряет.
const fs = require('fs')
const path = require('path')
const crypto = require('hypercore-crypto')
const b4a = require('b4a')
const Vault = require('./vault')
const { sameKey } = require('./transfer')

const PREFIX = 'my-'
const HOUR = 60 * 60 * 1000
// Та же запись — вместе с комментарием: отличается хоть чем-то — останутся обе
const sameAll = (e) => sameKey(e) + (e.note || '')
const isOwnCode = (code) =>
  String(code || '')
    .trim()
    .toLowerCase()
    .startsWith(PREFIX)
// Приглашение в личную базу из кода своего устройства
function parseOwnCode(code) {
  if (!isOwnCode(code)) throw new Error('Это не код своего устройства: он начинается с «my-»')
  const invite = String(code).trim().slice(PREFIX.length)
  Vault.parseInvite(invite)
  return invite
}

class Own {
  // shared — общий сундук; onchange(event) — 'update' и 'requests' для окна
  constructor(dir, shared, onchange) {
    this.dir = dir
    this.file = path.join(dir, 'own.json')
    this.shared = shared
    this.onchange = onchange
    this.vault = null
    // Личная база другого компьютера, куда просимся
    this.next = null
    this.blind = null
    this.syncing = null
    this.again = false
    // Перенос записей и смена папки: запросы окна ждут
    this.moving = null
    this.load()
  }

  make(name) {
    return new Vault(
      path.join(this.dir, name),
      (event) => {
        if (event === 'update') this.changed()
        if (event === 'update' || event === 'requests') this.onchange(event)
      },
      { own: true }
    )
  }

  load() {
    this.where = { dir: 'personal', next: null }
    if (fs.existsSync(this.file)) this.where = JSON.parse(fs.readFileSync(this.file, 'utf8'))
    this.vault = this.make(this.where.dir)
    this.next = null
  }

  save(where) {
    const next = this.file + '.new'
    const fd = fs.openSync(next, 'w')
    try {
      fs.writeSync(fd, JSON.stringify(where))
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(next, this.file)
    this.where = where
  }

  // Папки личных баз, на которые own.json больше не указывает
  sweep() {
    if (!fs.existsSync(this.file)) return
    for (const name of fs.readdirSync(this.dir)) {
      if (!/^personal(-[0-9a-f]{16})?$/.test(name) || name === this.where.dir || name === this.where.next) continue
      try {
        fs.rmSync(path.join(this.dir, name), { recursive: true, force: true })
      } catch (err) {
        console.error('own sweep', err.message)
      }
    }
  }

  async open({ blind, code = null, name = '' }) {
    this.blind = blind
    await this.vault.open(code ? parseOwnCode(code) : null, { blind, name })
    if (this.where.next) {
      this.next = this.make(this.where.next)
      // Папка есть, а входа в ней ещё нет (обрыв до записи state.json) — просто забыть
      if (this.next.exists()) await this.next.open(null, { blind })
      else {
        this.next = null
        this.save({ dir: this.where.dir, next: null })
      }
    }
    this.sweep()
    this.changed()
  }

  async close() {
    await Promise.allSettled([this.vault.close(), this.next && this.next.close()])
    this.next = null
  }

  // Состояние для окна
  info() {
    const { waiting, rejected = null, revoked = false, orphan = false } = this.vault.info()
    const next = this.next && this.next.info()
    return {
      waiting,
      rejected,
      revoked,
      orphan,
      joining: next ? { name: next.name || '', rejected: next.rejected || null, waiting: next.waiting } : null
    }
  }

  // Что-то поменялось в личной базе или в общем сундуке: по очереди, без наложений
  changed() {
    this.again = true
    if (this.syncing) return
    this.syncing = (async () => {
      while (this.again) {
        this.again = false
        try {
          await this.sync()
        } catch (err) {
          console.error('own', err.message)
          // Сети или базы в этот миг не было: повторить, не дожидаясь следующего обновления
          setTimeout(() => this.vault.base && this.changed(), 5000)
        }
      }
      this.syncing = null
    })()
  }

  async sync() {
    if (this.next) return this.settleJoin()
    const { vault, shared } = this
    if (!vault.base || !vault.network || !(await vault.accepted())) return
    const members = await vault.members()
    const me = members.find((m) => m.me)
    if (shared.wantsLink()) {
      if (!me.want) await vault.note({ type: 'own.want' })
      const link = await vault.base.view.get('link/' + me.key)
      if (link !== null) await shared.link(link.value.code)
      return
    }
    if (!shared.base || !(await shared.accepted())) return
    const key = shared.localKey()
    if (me.shared !== key) await vault.note({ type: 'own.shared', key })
    // Своему новому устройству — код общего сундука
    for (const m of members) {
      if (m.me || m.moving || !m.want) continue
      const link = await vault.base.view.get('link/' + m.key)
      if (link !== null && link.value.expires > Date.now() + HOUR) continue
      const { code, expires } = await shared.inviteOwn()
      await vault.note({ type: 'own.link', to: m.key, code, expires })
    }
  }

  needBase() {
    if (!this.vault.base) throw new Error('Личных записей на этом устройстве нет')
  }

  // Свои устройства. inShared: есть ли устройство в общем сундуке
  async list() {
    if (!this.vault.base) return []
    const there = this.shared.base ? new Set((await this.shared.members()).map((m) => m.key)) : new Set()
    const mine = this.shared.base ? this.shared.localKey() : null
    return (await this.vault.members()).map(({ key, name, me, moving, shared }) => ({
      key,
      name,
      me,
      moving: !!moving,
      inShared: me ? mine !== null && there.has(mine) : there.has(shared)
    }))
  }

  // Как это устройство названо среди своих, а если никак — в общем сундуке
  async name() {
    for (const v of [this.vault, this.shared]) {
      const me = v.base ? (await v.members()).find((m) => m.me) : null
      if (me && me.name) return me.name
    }
    return ''
  }

  // Код для своего нового устройства
  async invite() {
    this.needBase()
    if (this.next) throw new Error('Этот компьютер сам ждёт подключения к другому вашему')
    if (!this.shared.base || !(await this.shared.accepted())) throw new Error('Сначала дождитесь, пока этот компьютер пустят в общий сундук')
    await this.vault.goOnline()
    const name = await this.name()
    const me = (await this.vault.members()).find((m) => m.me)
    if (name && !me.name) await this.vault.setName(name)
    const { code, expires } = await this.vault.inviteOwn()
    return { code: PREFIX + code, expires }
  }

  // Отключить своё устройство: личная база переезжает без него, общий сундук — если роль позволяет отзывать.
  // { shared: 'done' | 'none' | 'ask' } — отозвано, его там не было, или это сделает админ либо помощник
  async revoke(key) {
    this.needBase()
    const m = (await this.vault.members()).find((x) => x.key === key)
    if (!m || m.me) throw new Error('Такого устройства среди ваших нет')
    // Код общего сундука он мог получить, но ещё не использовать
    if (this.shared.base && (await this.shared.accepted())) await this.shared.note({ type: 'own.cancel' })
    await this.vault.revoke(key)
    const there = this.shared.base ? (await this.shared.members()).find((x) => x.key === m.shared) : null
    if (!there) return { shared: 'none' }
    const { role } = this.shared
    const mine = (await this.shared.members()).find((x) => x.me)
    if (!['admin', 'helper'].includes(role) || (there.role === 'admin' && there.person !== mine.person)) return { shared: 'ask' }
    await this.shared.revoke(there.key)
    return { shared: 'done' }
  }

  // Этот компьютер — к личным записям другого моего
  async join(code) {
    const invite = parseOwnCode(code)
    if (this.next) throw new Error('Заявка уже отправлена')
    if (this.vault.base && (await this.vault.members()).length > 1) throw new Error('Этот компьютер уже связан с другим вашим')
    if (this.shared.wantsLink()) throw new Error('Сначала дождитесь подключения')
    const dir = 'personal-' + b4a.toString(crypto.randomBytes(8), 'hex')
    const next = this.make(dir)
    this.save({ dir: this.where.dir, next: dir })
    this.next = next
    try {
      await next.open(invite, { blind: this.blind, name: await this.name() })
    } catch (err) {
      await this.cancelJoin()
      throw err
    }
    return true
  }

  async cancelJoin() {
    const { next } = this
    if (!next) return true
    if (this.moving) throw new Error('Вас уже пустили: записи переносятся')
    this.next = null
    await next.close()
    this.save({ dir: this.where.dir, next: null })
    this.sweep()
    return true
  }

  // Пустили: перенести здешние записи и перейти на общую личную базу
  async settleJoin() {
    const { next } = this
    if (!next.base || !(await next.accepted()) || this.next !== next) return
    this.moving = this.takeOver(next)
    try {
      await this.moving
    } finally {
      this.moving = null
    }
    this.again = true
    this.onchange('update')
  }

  async takeOver(next) {
    const old = this.vault
    if (old.base) {
      const have = new Map((await next.list()).map((e) => [sameAll(e), e.id]))
      const entries = (await old.list()).filter((e) => !e.trashed && !have.has(sameAll(e)))
      const keyOf = (t) => (t.env ? 'среда ' : 'вкладка ') + t.name.toLowerCase()
      const ids = new Map([...(await next.tabs()), ...(await next.envs())].map((t) => [keyOf(t), t.id]))
      const renamed = new Map()
      for (const t of [...(await old.tabs()), ...(await old.envs())]) {
        const key = keyOf(t)
        // Вкладок уже полно — запись перейдёт без вкладки
        if (!ids.has(key)) ids.set(key, await next.putTab({ name: t.name, env: !!t.env }))
        renamed.set(t.id, ids.get(key))
      }
      const moved = []
      for (const e of entries) {
        const past = (await old.history(e.id)).slice(1).reverse()
        moved.push({ ...e, newId: crypto.randomBytes(8).toString('hex'), past, tabs: e.tabs.map((id) => renamed.get(id)).filter(Boolean) })
      }
      await next.putMany(moved)
      // Избранное: у личных записей здесь новые id, у общих — прежние
      const newIds = new Map(moved.map((e) => [e.id, e.newId]))
      for (const e of await old.list()) if (!newIds.has(e.id) && have.has(sameAll(e))) newIds.set(e.id, have.get(sameAll(e)))
      await next.star(
        (await old.stars()).map((id) => newIds.get(id) || id),
        true
      )
    }
    this.save({ dir: path.basename(next.dir), next: null })
    this.vault = next
    this.next = null
    await old.close()
    this.sweep()
  }
}

module.exports = { Own, isOwnCode, parseOwnCode }
