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
  if (event === 'requests') return send({ event, data: unlocked ? data : [] })
  if (event !== 'update') return send({ event, data })
  if (timers.has(event)) return
  timers.set(
    event,
    setTimeout(() => {
      timers.delete(event)
      // Пока заблокировано, приглашение и прочее в окно не уходит: только знак, что сундук изменился
      send({ event, data: unlocked ? vault.info() : null })
    }, 50)
  )
}
const vault = new Vault(dir, emit)
// Личная база — рядом, в своей папке, без сети. Создаётся сама при первом открытии
const personal = new Vault(path.join(dir, 'personal'), () => {}, { network: false })
const pick = (scope) => (scope === 'personal' ? personal : vault)

// Пин-код устройства (core/pin.js). Сундук открывается только после него.
// Заблокировано (lock, простой в окне): сундук остаётся открытым и синхронизируется с командой,
// но записи ядро не отдаёт и не принимает, пока пин-код не введут снова
const pin = new Pin(dir)
let unlocked = false
let opened = false

async function openBoth(invite = null, name = '', words = null) {
  const blind = pin.blind()
  const info = await vault.open(invite, { blind, name, words })
  await personal.open(null, { blind })
  opened = true
  // После смены пин-кода Autobase при открытии перешифровал ключи обоих сундуков новым ключом
  pin.rotated()
  return info
}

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
    if (params && params.invite) parseInviteOrThrow(params.invite)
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
    if (!opened) pin.bind(params.pin)
    const info = opened ? vault.info() : await openBoth()
    unlocked = true
    return { ok: true, info }
  },
  lock: () => {
    unlocked = false
    return true
  },
  // Сменить пин-код: { ok: true } или, если старый неверный, { ok: false, left, wait }.
  // Сундуки закрываются и открываются заново — при открытии Autobase перешифровывает их ключи новым ключом
  changePin: async (params) => {
    needUnlocked()
    pin.useDevice(params && params.device)
    const res = pin.change(params && params.old, params && params.pin)
    if (!res.ok) return res
    await Promise.allSettled([vault.close(), personal.close()])
    opened = false
    await openBoth()
    emit('update')
    return { ok: true }
  },
  // «Забыли пин-код»: стереть сундук с этого устройства. Общие записи вернутся при новом входе по
  // приглашению, личные пропадут. Только из заблокированного состояния
  reset: async () => {
    if (unlocked) throw new Error('Сначала заблокируйте Секретницу')
    await Promise.allSettled([vault.close(), personal.close()])
    fs.rmSync(dir, { recursive: true, force: true })
    pin.key = null
    opened = false
    return true
  },
  info: async () => {
    needUnlocked()
    return { ...vault.info(), accepted: await vault.accepted() }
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
  // Роли и вход (core/vault.js): приглашение с ролью, заявки на вход, участники
  invite: (params) => {
    needUnlocked()
    return vault.invite(params && params.role)
  },
  requests: () => {
    needUnlocked()
    return vault.requestList()
  },
  admit: (params) => {
    needUnlocked()
    return vault.admit(params && params.key)
  },
  refuse: (params) => {
    needUnlocked()
    return vault.refuse(params && params.key)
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
    return vault.revoke(params && params.key)
  },
  // Доступ отозван или сундук переехал без ключа для этого устройства: войти по новому приглашению
  rejoin: async (params) => {
    needUnlocked()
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
  setName: (params) => {
    needUnlocked()
    return vault.setName(params && params.name)
  },
  // Свои вкладки: общие (вкладки команды) и личные (видны только вам). [{ id, name, order, scope }]
  tabs: async () => {
    needUnlocked()
    const tag = (scope) => (t) => ({ ...t, scope })
    return [...(await vault.tabs()).map(tag('shared')), ...(await personal.tabs()).map(tag('personal'))]
  },
  // { scope, id?, name, order? } — создать (без id) или переименовать; общие меняют админ и помощник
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
    const all = [...(await vault.list()).map(tag('shared')), ...(await personal.list()).map(tag('personal'))]
    // В списке запись видна по сайту; у старых записей без сайта — по названию
    const name = (e) => (e.site || e.title || e.login).replace(/^https?:\/\/(www\.)?/i, '').toLowerCase()
    return all.sort((a, b) => name(a).localeCompare(name(b)))
  },
  exists: () => vault.exists(),
  ping: () => 'pong'
}

let closing = null
function shutdown() {
  if (closing) return closing
  closing = Promise.allSettled([vault.close(), personal.close()]).finally(async () => {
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
