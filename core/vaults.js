// Сундуки этого компьютера. Первый ('shared') лежит в корне папки данных, как до 0.0.23, остальные — в vaults/<scope>,
// у каждого своя база, свои участники и роли. Личная база — отдельно (core/own.js).
//
// vaults.json: { list: [{ scope, want, title }], skip: [id] }
//   want — id сундука, который ждём со своего другого компьютера (id — см. Vault.person); у остальных null
//   skip — какие сундуки со своих компьютеров сюда не брать: их здесь убрали или из них отозвали
// Папка, которой в списке нет, — след оборванного удаления: стираем при открытии.
const fs = require('fs')
const path = require('path')
const crypto = require('hypercore-crypto')
const b4a = require('b4a')
const Vault = require('./vault')

const ROOT = 'shared'
const MAX_VAULTS = 16
const isScope = (scope) => typeof scope === 'string' && /^v[0-9a-f]{16}$/.test(scope)

class Vaults {
  // onchange(event, data, scope) — события сундуков
  constructor(dir, onchange) {
    this.dir = dir
    this.file = path.join(dir, 'vaults.json')
    this.folder = path.join(dir, 'vaults')
    this.onchange = onchange
    this.blind = null
    this.root = new Vault(dir, (event, data) => onchange(event, data, ROOT))
    this.more = new Map()
    // Не открылись при запуске: повреждённая папка не должна закрыть остальные сундуки
    this.broken = new Set()
    this.load()
  }

  load() {
    this.where = { list: [], skip: [] }
    if (fs.existsSync(this.file)) this.where = { ...this.where, ...JSON.parse(fs.readFileSync(this.file, 'utf8')) }
    this.where.list = this.where.list.filter((v) => v && isScope(v.scope))
    this.more.clear()
    this.broken.clear()
  }

  save() {
    const next = this.file + '.new'
    const fd = fs.openSync(next, 'w')
    try {
      fs.writeSync(fd, JSON.stringify(this.where))
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }
    fs.renameSync(next, this.file)
  }

  make(scope) {
    const vault = new Vault(path.join(this.folder, scope), (event, data) => this.more.get(scope) === vault && this.onchange(event, data, scope))
    this.more.set(scope, vault)
    return vault
  }

  // [{ scope, vault }], первый сундук — первым
  all() {
    return [{ scope: ROOT, vault: this.root }, ...[...this.more].map(([scope, vault]) => ({ scope, vault }))]
  }

  get(scope) {
    const vault = !scope || scope === ROOT ? this.root : this.more.get(scope)
    if (!vault) throw new Error('Такого сундука на этом компьютере нет')
    return vault
  }

  async openRoot(invite, options) {
    this.blind = options.blind
    await this.root.open(invite, options)
  }

  // Остальные сундуки. false — какой-то не открылся: старый ключ пин-кода ещё нужен (Pin.rotated)
  async openMore() {
    this.sweep()
    await Promise.all(
      this.where.list.map(async ({ scope, want, title }) => {
        if (this.more.has(scope)) return
        const vault = this.make(scope)
        // Обрыв до первой записи state.json: сундук со своего компьютера попросим снова, а новый создать не успели
        if (!vault.exists() && !want) return this.forget(scope)
        try {
          await vault.open(null, { blind: this.blind, viaOwn: !!want, title })
        } catch (err) {
          console.error('сундук', scope, 'не открылся:', err.message)
          this.broken.add(scope)
          await vault.close().catch(() => {})
        }
      })
    )
    return this.broken.size === 0
  }

  sweep() {
    if (!fs.existsSync(this.folder)) return
    for (const name of fs.readdirSync(this.folder)) {
      if (this.where.list.some((v) => v.scope === name)) continue
      try {
        fs.rmSync(path.join(this.folder, name), { recursive: true, force: true })
      } catch (err) {
        console.error('vaults sweep', err.message)
      }
    }
  }

  // Новый сундук (title), вход в чужой (invite) или сундук со своего другого компьютера (want)
  // или возврат прав админа по листу (words)
  async add({ title = '', name = '', invite = null, words = null, want = null }) {
    if (this.where.list.length + 1 >= MAX_VAULTS) throw new Error(`Больше ${MAX_VAULTS} сундуков открыть нельзя`)
    if (invite) Vault.parseInvite(invite)
    const scope = 'v' + b4a.toString(crypto.randomBytes(8), 'hex')
    this.where.list.push({ scope, want, title })
    this.save()
    const vault = this.make(scope)
    try {
      await vault.open(invite, { blind: this.blind, name, title, words, viaOwn: !!want })
    } catch (err) {
      await this.drop(scope)
      throw err
    }
    return scope
  }

  forget(scope) {
    this.more.delete(scope)
    this.broken.delete(scope)
    this.where.list = this.where.list.filter((v) => v.scope !== scope)
    this.save()
  }

  // Стереть сундук с этого компьютера
  async drop(scope) {
    const vault = this.more.get(scope)
    if (!vault) return
    this.forget(scope)
    await vault.close().catch((err) => console.error('сундук не закрылся', err.message))
    this.sweep()
  }

  // Этот же человек в остальных сундуках: { found, unsure }
  //   found: [{ scope, title, key, name, sure, may }] — sure: сошёлся его знак, а не только имя;
  //          may: 'yes'; 'role' — его отзывает админ; 'moving' — не переехал после прошлого отзыва
  //   unsure: названия сундуков, про которые сказать нельзя: в них есть люди без знака (версии до 0.0.26)
  async elsewhere(scope, key) {
    const here = await this.get(scope).members()
    const target = here.find((m) => m.key === key)
    if (!target) throw new Error('Такого устройства в сундуке нет')
    const devices = here.filter((m) => m.person === target.person)
    const marks = new Set(devices.map((m) => m.mark).filter(Boolean))
    const names = new Set(devices.map((m) => m.name.toLowerCase()).filter(Boolean))
    const found = []
    const unsure = []
    for (const { scope: other, vault: v } of this.all()) {
      if (other === (scope || ROOT)) continue
      const title = v.title || 'Общее'
      if (this.broken.has(other)) unsure.push(title)
      if (this.broken.has(other) || !v.base || !(await v.accepted())) continue
      const members = await v.members()
      const mine = members.find((m) => m.me).person
      const people = new Map()
      for (const m of members) if (m.person !== mine) people.set(m.person, [...(people.get(m.person) || []), m])
      let strangers = false
      let met = false
      for (const theirs of people.values()) {
        const sure = theirs.some((m) => marks.has(m.mark))
        if (!sure && !theirs.some((m) => names.has(m.name.toLowerCase()))) {
          if (marks.size === 0 || !theirs.some((m) => m.mark)) strangers = true
          continue
        }
        met = met || sure
        // Отзывают по устройству, которое уже в нынешней базе
        const m = theirs.find((x) => !x.moving) || theirs[0]
        found.push({ scope: other, title, key: m.key, name: m.name, sure, may: !v.mayRevoke(m.role) ? 'role' : m.moving ? 'moving' : 'yes' })
      }
      if (strangers && !met) unsure.push(title)
    }
    return { found, unsure }
  }

  // Отозвать и из других сундуков, все устройства человека. Один сундук не помешает остальным.
  // { done, failed, left } — названия сундуков и устройства, оставшиеся без нового ключа
  async revokeMore(list) {
    const out = { done: [], failed: [], left: [] }
    for (const { scope, key } of list) {
      const v = this.get(scope)
      try {
        out.left.push(...(await v.revoke(key, true)).left)
        out.done.push(v.title || 'Общее')
      } catch (err) {
        console.error('отзыв из сундука', scope, err.message)
        out.failed.push(v.title || 'Общее')
      }
    }
    return out
  }

  // Какой сундук ждёт это место со своего компьютера, и обратно
  wanted(id) {
    const found = this.where.list.find((v) => v.want === id)
    return found ? this.more.get(found.scope) : null
  }

  skips(id) {
    return this.where.skip.includes(id)
  }

  skip(id) {
    if (!id || this.skips(id)) return
    this.where.skip = [...this.where.skip, id].slice(-200)
    this.save()
  }

  async close() {
    await Promise.allSettled(this.all().map(({ vault }) => vault.close()))
    this.more.clear()
    this.broken.clear()
  }
}

module.exports = { Vaults, ROOT }
