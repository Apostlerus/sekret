// Ядро Секретницы: отдельный процесс Bare рядом с окном Tauri.
// Окно (через Rust) и ядро говорят строками JSON по stdin/stdout:
//   запрос   { id, method, params }
//   ответ    { id, result }  или  { id, error }
//   событие  { event, data }
// stderr — для отладочных строк, окно его не читает.
//
// Запуск: bare core/main.js <папка данных>
// Под Node тоже запускается (так работают проверки): node core/main.js <папка данных>
const fs = require('fs')
const path = require('path')
const Vault = require('./vault')
const parseInviteOrThrow = Vault.parseInvite
const { parseWords } = require('./recovery')
const { Pin } = require('./pin')
const { Own, isOwnCode, parseOwnCode } = require('./own')
const { sealCopy, copyOf, openCopy, readCsv, sameKey, tooBig } = require('./transfer')

const isBare = typeof Bare !== 'undefined'
const argv = isBare ? Bare.argv : process.argv
if (isBare) {
  Bare.on('uncaughtException', (err) => console.error('uncaught [' + Bare.argv[2] + ']:', err && err.code, err && err.stack ? err.stack : err))
  Bare.on('unhandledRejection', (err) => console.error('unhandled:', err && err.stack ? err.stack : err))
}
const dir = argv[2]
if (!dir) throw new Error('Не задана папка данных')

// Куда писать ответы. Если третьим аргументом дано имя трубы (\\.\pipe\... на Windows, путь к сокету Unix
// на macOS и Linux), ядро открывает её
// сервером и пишет туда, а stdout не трогает. Так запускает окно Tauri: на синхронной анонимной трубе stdout,
// которую создаёт Rust, libuv под Tauri отдавал первую строку, а следующие застревали в очереди записи
// (write возвращал true, до окна ничего не доходило). Именованную трубу libuv открывает асинхронно, как в Node.
// Запросы по-прежнему идут через stdin: это направление работает.
const outPipe = argv[3] || null

let stdin
let stdout = null
if (isBare) {
  const Pipe = require('bare-pipe')
  stdin = new Pipe(0)
  if (outPipe) {
    const server = Pipe.createServer((conn) => {
      server.close() // окно одно
      conn.on('error', () => {})
      conn.on('close', shutdown) // окно закрылось
      stdout = conn
      flush()
    })
    server.listen(outPipe)
  } else {
    stdout = new Pipe(1)
  }
} else {
  stdin = process.stdin
  stdout = process.stdout
}

// Пишем по одной порции: следующая уходит, когда труба приняла предыдущую (обратный вызов write).
// Без этого частые события переполняют анонимную трубу на Windows, и запись падает с EAGAIN.
// До подключения окна к именованной трубе сообщения копятся в очереди
let queue = []
let writing = false
let drained = null
function flush() {
  if (writing || stdout === null) return
  if (queue.length === 0) {
    if (drained) drained()
    return
  }
  writing = true
  const chunk = queue.join('')
  queue = []
  stdout.write(chunk, () => {
    writing = false
    flush()
  })
}
const send = (message) => {
  queue.push(JSON.stringify(message) + '\n')
  flush()
}
const allWritten = () =>
  new Promise((resolve) => {
    if (stdout === null || (!writing && queue.length === 0)) return resolve()
    drained = resolve
  })

// Окну достаточно одного события на пачку изменений
const timers = new Map()
function emit(event, data) {
  // Заявки на вход — с именами, поэтому под замком уходит пустой список
  if (event === 'requests') return send({ event, data: unlocked ? requestsNow() : [] })
  if (event !== 'update') return send({ event, data })
  if (timers.has(event)) return
  timers.set(
    event,
    setTimeout(() => {
      timers.delete(event)
      // Пока заблокировано, приглашение и прочее в окно не уходит: только знак, что сундук изменился
      send({ event, data: unlocked ? infoNow() : null })
    }, 50)
  )
}
const vault = new Vault(dir, (event, data) => {
  if (event === 'update') own.changed()
  emit(event, data)
})
// Личная база и свои устройства (core/own.js). Личная база создаётся сама при первом открытии
const own = new Own(dir, vault, emit)
const pick = (scope) => (scope === 'personal' ? own.vault : vault)
const requestsNow = () => [...own.vault.requestList().map((r) => ({ ...r, own: true })), ...vault.requestList()]
function infoNow() {
  const info = { ...vault.info(), mine: own.info() }
  // «Что сменить»: отозванные из общего сундука и свои отключённые устройства
  info.changeAfter = [...new Set([...(info.changeAfter || []), ...own.vault.revokedNames])]
  // Новое своё устройство: сначала ждём личную базу, потом общий сундук. Отказать могут на первом шаге
  if (info.waiting && info.own) return { ...info, rejected: info.mine.rejected || info.rejected }
  return info
}

// Пин-код устройства (core/pin.js). Сундук открывается только после него.
// Заблокировано (lock, простой в окне): сундук остаётся открытым и синхронизируется с командой,
// но записи ядро не отдаёт и не принимает, пока пин-код не введут снова
const pin = new Pin(dir)
let unlocked = false
let opened = false

async function openBoth(invite = null, name = '', words = null) {
  const blind = pin.blind()
  // Код своего устройства: личная база придёт по нему, общий сундук — через неё
  const code = isOwnCode(invite) ? invite : null
  await vault.open(code ? null : invite, { blind, name, words, viaOwn: !!code })
  await own.open({ blind, code, name })
  opened = true
  // После смены пин-кода Autobase при открытии перешифровал ключи обоих сундуков новым ключом
  pin.rotated()
  return infoNow()
}

// Файл, который сейчас загружают: записи ждут здесь, пока человек выбирает, что взять. Замок и отмена стирают
let incoming = null

const SCOPES = ['personal', 'shared']
const live = async (scope) => (await pick(scope).list()).filter((e) => !e.trashed)

// Вкладки и среды из копии: с тем же названием — они, нет — новые. Кому нельзя или места нет — запись останется без вкладки
async function tabsFrom(scope, wanted) {
  const keyOf = (t) => (t.env ? 'среда ' : 'вкладка ') + String(t.name).toLowerCase()
  const have = new Map([...(await pick(scope).tabs()), ...(await pick(scope).envs())].map((t) => [keyOf(t), t.id]))
  const ids = new Map()
  for (const t of wanted) {
    const key = keyOf(t)
    if (!have.has(key)) {
      const id = await pick(scope)
        .putTab({ name: t.name, env: !!t.env })
        .catch(() => null)
      if (id) have.set(key, id)
    }
    if (have.has(key)) ids.set(t.id, have.get(key))
  }
  return ids
}

// Заявка — от своего устройства в личную базу, а не от человека в общий сундук
const mineAsks = (params) => own.vault.requestList().some((r) => r.key === (params && params.key))

function needUnlocked() {
  if (!unlocked) throw new Error('Секретница заблокирована: нужен пин-код')
}

const api = {
  // Что показать в окне: exists — сундук на устройстве есть; pin — пин-код задан; unlocked — введён;
  // wait — сколько мс ждать после неверных попыток; device — сундук привязан к ключу устройства.
  // params.device в open, setPin, unlock, changePin — ключ устройства из хранилища системы: его добавляет Rust, не окно
  status: () => ({ exists: vault.exists(), pin: pin.exists(), unlocked, wait: pin.wait(), device: pin.bound() }),
  // Новый сундук или вход по приглашению; params.pin — пин-код этого устройства
  open: async (params) => {
    if (vault.exists()) throw new Error('Сундук на этом устройстве уже есть')
    if (params && params.invite) isOwnCode(params.invite) ? parseOwnCode(params.invite) : parseInviteOrThrow(params.invite)
    if (params && params.words) parseWords(params.words)
    pin.useDevice(params && params.device)
    pin.create(params && params.pin)
    const info = await openBoth(params && params.invite, params && params.name, params && params.words)
    unlocked = true
    return info
  },
  // Сундук без пин-кода (до 0.0.9): задать пин-код. Ключ сундука Autobase перешифрует сам при открытии
  setPin: async (params) => {
    if (!vault.exists()) throw new Error('Сундука на этом устройстве нет')
    if (pin.exists()) throw new Error('Пин-код уже задан')
    pin.useDevice(params && params.device)
    pin.create(params && params.pin)
    const info = await openBoth()
    unlocked = true
    return info
  },
  // Ввод пин-кода: { ok: true, info } или { ok: false, left, wait }
  unlock: async (params) => {
    pin.useDevice(params && params.device)
    const res = pin.verify(params && params.pin)
    if (!res.ok) return res
    if (!opened) pin.upgrade(params.pin)
    const info = opened ? infoNow() : await openBoth()
    unlocked = true
    return { ok: true, info }
  },
  lock: () => {
    unlocked = false
    incoming = null
    return true
  },
  // Сменить пин-код: { ok: true } или, если старый неверный, { ok: false, left, wait }.
  // Сундуки закрываются и открываются заново — при открытии Autobase перешифровывает их ключи новым ключом
  changePin: async (params) => {
    needUnlocked()
    pin.useDevice(params && params.device)
    const res = pin.change(params && params.old, params && params.pin)
    if (!res.ok) return res
    await Promise.allSettled([vault.close(), own.close()])
    opened = false
    await openBoth()
    emit('update')
    return { ok: true }
  },
  // «Забыли пин-код»: стереть сундук с этого устройства. Общие записи вернутся при новом входе по
  // приглашению, личные пропадут. Только из заблокированного состояния
  reset: async () => {
    if (unlocked) throw new Error('Сначала заблокируйте Секретницу')
    await Promise.allSettled([vault.close(), own.close()])
    fs.rmSync(dir, { recursive: true, force: true })
    own.load()
    pin.key = null
    opened = false
    return true
  },
  info: async () => {
    needUnlocked()
    return { ...infoNow(), accepted: await vault.accepted() }
  },
  // params.scope: 'shared' (по умолчанию) или 'personal'
  put: (params) => {
    needUnlocked()
    return pick(params && params.scope).put(params)
  },
  // Корзина: удалить и вернуть может любой, кроме «только просмотр». Навсегда: личные — всегда, общие — админ
  trash: (params) => {
    needUnlocked()
    return pick(params && params.scope).mark('entry.trash', params && params.id)
  },
  restore: (params) => {
    needUnlocked()
    return pick(params && params.scope).mark('entry.restore', params && params.id)
  },
  purge: (params) => {
    needUnlocked()
    return pick(params && params.scope).mark('entry.purge', params && params.id)
  },
  // История записи: { scope, id } → версии от новой к старой; вернуть прежнюю — { scope, id, version }
  history: (params) => {
    needUnlocked()
    return pick(params && params.scope).history(params && params.id)
  },
  putBack: (params) => {
    needUnlocked()
    return pick(params && params.scope).putBack(params && params.id, params && params.version)
  },
  // Роли и вход (core/vault.js): приглашение с ролью, заявки на вход, участники
  invite: (params) => {
    needUnlocked()
    return vault.invite(params && params.role)
  },
  requests: () => {
    needUnlocked()
    return requestsNow()
  },
  admit: (params) => {
    needUnlocked()
    return mineAsks(params) ? own.vault.admit(params.key) : vault.admit(params && params.key)
  },
  refuse: (params) => {
    needUnlocked()
    return mineAsks(params) ? own.vault.refuse(params.key) : vault.refuse(params && params.key)
  },
  members: () => {
    needUnlocked()
    return vault.members()
  },
  setRole: (params) => {
    needUnlocked()
    return vault.setRole(params && params.key, params && params.role)
  },
  // Отозвать устройство: сундук переезжает в новую базу без него. { moved, left } — сколько устройств получили ключ
  // новой базы и кто остался без него (устройства без ящика: не обновлены)
  revoke: (params) => {
    needUnlocked()
    return vault.revoke(params && params.key, !!(params && params.all))
  },
  // Свои устройства (core/own.js): список, код для нового, отключить, подключить этот компьютер к другому своему
  devices: () => {
    needUnlocked()
    return own.list()
  },
  deviceInvite: (params) => {
    needUnlocked()
    return own.invite()
  },
  deviceRevoke: (params) => {
    needUnlocked()
    return own.revoke(params && params.key)
  },
  deviceJoin: (params) => {
    needUnlocked()
    return own.join(params && params.code)
  },
  deviceJoinCancel: () => {
    needUnlocked()
    return own.cancelJoin()
  },
  // Этот компьютер отключили от своих: завести личные записи заново
  personalRenew: async () => {
    needUnlocked()
    await own.vault.renew()
    return true
  },
  // Доступ отозван или сундук переехал без ключа для этого устройства: войти по новому приглашению
  rejoin: async (params) => {
    needUnlocked()
    if (isOwnCode(params && params.invite)) throw new Error('Это код своего устройства: его вводят в «Настройках», в разделе «Мои устройства»')
    return vault.rejoin(params && params.invite, { blind: pin.blind(), name: params && params.name })
  },
  // Передача прав админа: срок молчания (месяцев, 0 — не передавать), заявка помощника и её подтверждение через 14 дней
  setHandover: (params) => {
    needUnlocked()
    return vault.setHandover(params && params.months)
  },
  claim: () => {
    needUnlocked()
    return vault.claim()
  },
  confirmClaim: () => {
    needUnlocked()
    return vault.confirmClaim()
  },
  // Новый лист восстановления: { words } — 24 слова, показать один раз
  createSheet: () => {
    needUnlocked()
    return vault.createSheet()
  },
  // Имя устройства: одно и то же в общем сундуке и среди своих
  setName: async (params) => {
    needUnlocked()
    if (own.vault.base) await own.vault.setName(params && params.name)
    return vault.setName(params && params.name)
  },
  // Свои вкладки: общие (вкладки команды) и личные (видны только вам). [{ id, name, order, scope }]
  tabs: async () => {
    needUnlocked()
    const tag = (scope) => (t) => ({ ...t, scope })
    return [...(await vault.tabs()).map(tag('shared')), ...(await own.vault.tabs()).map(tag('personal'))]
  },
  // Среды: прод, стейдж, тест и свои. Устроены как вкладки, метка записи — в том же поле tabs
  envs: async () => {
    needUnlocked()
    const tag = (scope) => (t) => ({ ...t, scope })
    return [...(await vault.envs()).map(tag('shared')), ...(await own.vault.envs()).map(tag('personal'))]
  },
  // { scope, id?, name, order?, env? } — создать (без id) или переименовать; общие меняют админ и помощник
  tabPut: (params) => {
    needUnlocked()
    return pick(params && params.scope).putTab(params || {})
  },
  tabDel: (params) => {
    needUnlocked()
    return pick(params && params.scope).delTab(params && params.id)
  },
  list: async () => {
    needUnlocked()
    const tag = (scope) => (e) => ({ ...e, scope })
    const stars = new Set(await own.vault.stars())
    const all = [...(await vault.list()).map(tag('shared')), ...(await own.vault.list()).map(tag('personal'))].map((e) => ({ ...e, star: stars.has(e.id) }))
    // В списке запись видна по сайту; у старых записей без сайта — по названию
    const name = (e) => (e.site || e.title || e.login).replace(/^https?:\/\/(www\.)?/i, '').toLowerCase()
    // Избранное — сверху
    return all.sort((a, b) => b.star - a.star || name(a).localeCompare(name(b)))
  },
  // В избранное и из него: { id, on }. Хранится в личной базе, поэтому команда его не видит и доступно оно при любой роли
  star: (params) => {
    needUnlocked()
    return own.vault.star([String(params && params.id)], !!(params && params.on))
  },
  // Копия в файл (core/transfer.js): { scopes, password } → { text, count }. Корзина в копию не входит
  exportCopy: async (params) => {
    needUnlocked()
    const scopes = SCOPES.filter((s) => params && Array.isArray(params.scopes) && params.scopes.includes(s))
    const data = { at: Date.now() }
    let count = 0
    for (const scope of scopes) {
      const entries = (await live(scope)).map(({ title, site, login, password, note, fields, tabs }) => ({ title, site, login, password, note, fields, tabs }))
      data[scope] = { entries, tabs: [...(await pick(scope).tabs()), ...(await pick(scope).envs())].map(({ id, name, env }) => ({ id, name, env: !!env })) }
      count += entries.length
    }
    if (count === 0) throw new Error('Сохранять нечего: записей нет')
    return { text: sealCopy(data, params.password), count }
  },
  // Прочитать файл: { text, password? } → { needPassword } или { source, at, empty, items }. Пароли в окно не уходят;
  // own — раздел записи в копии (у CSV нет), dup — в каких разделах такая запись уже есть, cut — не поместится целиком
  importRead: async (params) => {
    needUnlocked()
    incoming = null
    const text = String((params && params.text) || '').replace(/^\uFEFF/, '')
    const file = copyOf(text)
    let next
    if (file) {
      if (!params.password) return { needPassword: true }
      const data = openCopy(file, params.password)
      if (data === null) throw new Error('Пароль копии не подходит')
      const entries = SCOPES.flatMap((s) => (data[s] ? data[s].entries.map((e) => ({ ...e, own: s })) : []))
      next = { source: 'copy', at: data.at, empty: 0, entries, tabs: { personal: data.personal?.tabs ?? [], shared: data.shared?.tabs ?? [] } }
    } else next = { ...readCsv(text), at: null, tabs: null }
    const have = {}
    for (const s of SCOPES) have[s] = new Set((await live(s)).map(sameKey))
    const seen = new Set()
    const items = next.entries.map((e, i) => {
      const key = sameKey(e)
      // Повтор внутри самого файла
      const twice = seen.has((e.own || '') + key)
      seen.add((e.own || '') + key)
      return {
        i,
        site: e.site || e.title || '',
        login: e.login,
        note: e.note,
        own: e.own || null,
        dup: SCOPES.filter((s) => twice || have[s].has(key)),
        cut: tooBig(e)
      }
    })
    needUnlocked()
    incoming = next
    return { source: next.source, at: next.at, empty: next.empty, items }
  },
  // Взять выбранное: { items: [i], scope } — scope нужен только CSV, записи копии идут в свои разделы
  importPut: async (params) => {
    needUnlocked()
    if (!incoming) throw new Error('Файл уже закрыт: выберите его снова')
    const { entries, tabs } = incoming
    const chosen = [...new Set(params && params.items)].map((i) => entries[i]).filter(Boolean)
    const groups = new Map()
    for (const e of chosen) {
      const scope = e.own || (params.scope === 'shared' ? 'shared' : 'personal')
      if (!groups.has(scope)) groups.set(scope, [])
      groups.get(scope).push(e)
    }
    // Сначала проверить права во всех разделах, чтобы не загрузить половину
    for (const scope of groups.keys()) await pick(scope).needWrite()
    let count = 0
    for (const [scope, list] of groups) {
      const used = new Set(list.flatMap((e) => e.tabs || []))
      const ids = tabs
        ? await tabsFrom(
            scope,
            tabs[scope].filter((t) => used.has(t.id))
          )
        : new Map()
      count += await pick(scope).putMany(list.map((e) => ({ ...e, tabs: (e.tabs || []).map((t) => ids.get(t)).filter(Boolean) })))
    }
    incoming = null
    return { count }
  },
  importDrop: () => {
    incoming = null
    return true
  },
  exists: () => vault.exists(),
  ping: () => 'pong'
}

let closing = null
function shutdown() {
  if (closing) return closing
  closing = Promise.allSettled([vault.close(), own.close()]).finally(async () => {
    await allWritten()
    if (isBare) Bare.exit(0)
    else process.exit(0)
  })
  return closing
}

async function handle(line) {
  let req
  try {
    req = JSON.parse(line)
  } catch {
    return
  }
  const { id, method, params } = req
  if (method === 'close') {
    send({ id, result: true })
    return shutdown()
  }
  if (!Object.hasOwn(api, method)) return send({ id, error: 'Нет такого запроса: ' + method })
  try {
    // Личные записи переезжают в базу другого своего компьютера: подождать, чтобы ничего не записать в старую
    if (own.moving) await own.moving.catch(() => {})
    send({ id, result: (await api[method](params)) ?? null })
  } catch (err) {
    send({ id, error: err && err.message ? err.message : String(err) })
  }
}

let buffer = ''
stdin.on('data', (chunk) => {
  buffer += chunk.toString()
  let at
  while ((at = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, at).trim()
    buffer = buffer.slice(at + 1)
    if (line) handle(line)
  }
})
// Окно закрылось — ядро уходит вслед
stdin.on('end', shutdown)
stdin.on('close', shutdown)

// Если окно снято принудительно, конец stdin до Bare на Windows не доходит, и ядро остаётся сиротой
// с открытой базой. Поэтому раз в 2 секунды проверяем, жив ли родитель
if (isBare) {
  const os = require('bare-os')
  const parent = os.ppid()
  const watch = setInterval(() => {
    try {
      os.kill(parent, 0)
    } catch {
      clearInterval(watch)
      shutdown()
    }
  }, 2000)
}

send({ event: 'ready', data: { runtime: isBare ? 'bare' : 'node' } })
