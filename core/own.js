// Свои устройства: личная база человека и связка его компьютеров.
//
// Личная база живёт в своей папке рядом с общим сундуком. Какая папка нынешняя, говорит own.json: { dir, next }.
// Код своего устройства («my-» и приглашение в личную базу) вводят в двух местах:
//   1. При первом запуске. Личная база приходит с другого компьютера, за ней — общий сундук (см. sync).
//   2. В настройках компьютера, где Секретница уже есть (join). Личная база другого компьютера открывается рядом, в папке
//      next; когда пустят, сюда переносятся здешние личные записи, и next становится нынешней.
// Сундуки у человека одни на всех его компьютерах (syncVaults): личная база помнит, какие они, и своё устройство, у
// которого сундук есть, даёт код тому, у которого нет. Пускают такое устройство без вопросов, см. core/vault.js.
// Первый сундук нового компьютера приходит прежним путём (own.want, own.link): его знают и версии до 0.0.23.
// Старая папка стирается только после того, как own.json указывает на новую: обрыв в любом месте записей не теряет.
const fs = require('fs')
const path = require('path')
const crypto = require('hypercore-crypto')
const b4a = require('b4a')
const Vault = require('./vault')
const { sameKey } = require('./transfer')
const { ROOT } = require('./vaults')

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
  // vaults — сундуки (core/vaults.js); onchange(event) — 'update' и 'requests' для окна
  constructor(dir, vaults, onchange) {
    this.dir = dir
    this.file = path.join(dir, 'own.json')
    this.vaults = vaults
    this.shared = vaults.root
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
    if (!vault.base || !(await vault.accepted())) return
    await this.signVaults()
    if (!vault.network) return
    const members = await vault.members()
    const me = members.find((m) => m.me)
    if (shared.wantsLink()) {
      if (!me.want) await vault.note({ type: 'own.want' })
      const link = await vault.base.view.get('link/' + me.key)
      if (link !== null) await shared.link(link.value.code)
      return
    }
    if (shared.base && (await shared.accepted())) await this.syncRoot(members, me)
    // Первый сундук ещё в пути: какой он, узнаем, когда придёт
    else if (shared.state && shared.state.pending) return
    await this.syncVaults()
  }

  // Мой знак — в каждый сундук: по нему видно, что в разных сундуках это один человек
  async signVaults() {
    const ident = await this.vault.ident()
    for (const { vault: v } of this.vaults.all()) if (v.base && (await v.accepted())) await v.sign(ident)
  }

  async syncRoot(members, me) {
    const { vault, shared } = this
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

  // Все сундуки человека — на всех его компьютерах
  async syncVaults() {
    const { vault, vaults } = this
    const members = await vault.members()
    const me = members.find((m) => m.me)
    const known = new Map((await vault.ownVaults()).map((v) => [v.id, v]))
    const here = new Map()
    const bases = new Set()
    for (const { scope, vault: v } of vaults.all()) {
      const id = v.person()
      if (!v.base || !(await v.accepted())) {
        // Отозвали: сундук здесь стёрт, но просить его у себя же не надо
        if (id) here.set(id, null)
        continue
      }
      const { gone, epoch } = known.get(id) || {}
      // Убрали на другом своём компьютере. Или это второй вход в сундук, который здесь уже есть
      const base = b4a.toString(v.base.key, 'hex')
      if (scope !== ROOT && (gone || bases.has(base))) {
        if (!gone) vaults.skip(id)
        await vaults.drop(scope)
        this.onchange('update')
        continue
      }
      bases.add(base)
      here.set(id, v)
      if (gone) continue
      if (epoch === undefined || epoch < v.epoch()) await vault.note({ type: 'own.vault', id, key: base, epoch: v.epoch(), name: v.title })
      if (me.seats[id] !== v.localKey()) await vault.note({ type: 'own.seat', id, key: v.localKey() })
    }
    // Чего здесь нет
    for (const { id, key, gone, name } of known.values()) {
      if (gone || here.has(id) || vaults.skips(id) || vaults.all().some(({ vault: v }) => v.knows(key))) continue
      let waiting = vaults.wanted(id)
      if (!waiting) {
        waiting = vaults.get(await vaults.add({ want: id, title: name, name: me.name }))
        this.onchange('update')
      }
      if (!me.wishes.includes(id)) await vault.note({ type: 'own.wish', id })
      const code = await vault.base.view.get(`code/${me.key}/${id}`)
      if (code !== null) await waiting.link(code.value.code)
    }
    // Чего нет у других моих компьютеров
    for (const m of members) {
      if (m.me || m.moving) continue
      for (const id of m.wishes) {
        const v = here.get(id)
        if (!v) continue
        const code = await vault.base.view.get(`code/${m.key}/${id}`)
        if (code !== null && code.value.expires > Date.now() + HOUR) continue
        const { code: next, expires } = await v.inviteOwn()
        await vault.note({ type: 'own.code', to: m.key, id, code: next, expires })
      }
    }
  }

  // Убрать сундук: со всех своих компьютеров. Из которого отозвали — только отсюда
  async removeVault(scope) {
    if (scope === ROOT) throw new Error('Первый сундук убрать нельзя: в нём живёт эта Секретница')
    const v = this.vaults.get(scope)
    const id = v.person()
    if (v.base && (await v.accepted())) {
      const members = await v.members()
      const me = members.find((m) => m.me)
      if (v.role === 'admin' && members.some((m) => m.person !== me.person))
        throw new Error('Вы админ этого сундука, а в нём ещё есть люди: без вас ими некому управлять. Сначала отзовите их в «Участниках»')
      if (this.vault.base) await this.vault.note({ type: 'own.gone', id })
    } else if (this.vaults.where.list.some((x) => x.scope === scope && x.want)) throw new Error('Сундук ещё едет с другого вашего компьютера')
    this.vaults.skip(id)
    await this.vaults.drop(scope)
    return true
  }

  needBase() {
    if (!this.vault.base) throw new Error('Личных записей на этом устройстве нет')
  }

  // Свои устройства. inShared: есть ли устройство в первом сундуке; missing — названия остальных, которых на нём ещё нет
  async list() {
    if (!this.vault.base) return []
    const there = this.shared.base ? new Set((await this.shared.members()).map((m) => m.key)) : new Set()
    const mine = this.shared.base ? this.shared.localKey() : null
    const more = []
    for (const { scope, vault: v } of this.vaults.all())
      if (scope !== ROOT && v.base && (await v.accepted())) more.push({ id: v.person(), title: v.title, there: new Set((await v.members()).map((m) => m.key)) })
    return (await this.vault.members()).map(({ key, name, me, moving, shared, seats }) => ({
      key,
      name,
      me,
      moving: !!moving,
      missing: me ? [] : more.filter((v) => !v.there.has(seats[v.id])).map((v) => v.title),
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
    if (!this.shared.base || !(await this.shared.accepted())) throw new Error('Сначала дождитесь, пока этот компьютер пустят в первый сундук')
    await this.vault.goOnline()
    const name = await this.name()
    const me = (await this.vault.members()).find((m) => m.me)
    if (name && !me.name) await this.vault.setName(name)
    const { code, expires } = await this.vault.inviteOwn()
    return { code: PREFIX + code, expires }
  }

  // Отключить своё устройство: личная база переезжает без него, сундуки — если роль позволяет отзывать.
  // { done, ask } — из каких сундуков отозвано и из каких его отзовёт админ либо помощник (названия)
  async revoke(key) {
    this.needBase()
    const m = (await this.vault.members()).find((x) => x.key === key)
    if (!m || m.me) throw new Error('Такого устройства среди ваших нет')
    const open = []
    for (const { scope, vault: v } of this.vaults.all()) {
      if (!v.base || !(await v.accepted())) continue
      // Код сундука он мог получить, но ещё не использовать
      await v.note({ type: 'own.cancel' })
      open.push({ v, title: v.title || 'Общее', seat: scope === ROOT ? m.shared || m.seats[v.person()] : m.seats[v.person()] })
    }
    await this.vault.revoke(key)
    const done = []
    const ask = []
    for (const { v, title, seat } of open) {
      const members = await v.members()
      const there = members.find((x) => x.key === seat)
      if (!there) continue
      const mine = members.find((x) => x.me)
      try {
        if (!['admin', 'helper'].includes(v.role) || (there.role === 'admin' && there.person !== mine.person)) ask.push(title)
        else {
          await v.revoke(there.key)
          done.push(title)
        }
      } catch (err) {
        // Один сундук не помешает отозвать из остальных
        console.error('отзыв из сундука', err.message)
        ask.push(title)
      }
    }
    return { done, ask }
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
