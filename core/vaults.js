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
