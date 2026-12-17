// Ядро Секретницы: отдельный процесс Bare рядом с окном Tauri.
// Окно (через Rust) и ядро говорят строками JSON по stdin/stdout:
//   запрос   { id, method, params }
//   ответ    { id, result }  или  { id, error }
//   событие  { event, data }
// stderr — для отладочных строк, окно его не читает.
//
// Запуск: bare core/main.js <папка данных>
// Под Node тоже запускается (так работают проверки): node core/main.js <папка данных>
const path = require('path')
const Vault = require('./vault')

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
  if (event !== 'update') return send({ event, data })
  if (timers.has(event)) return
  timers.set(
    event,
    setTimeout(() => {
      timers.delete(event)
      send({ event, data: vault.info() })
    }, 50)
  )
}
const vault = new Vault(dir, emit)
// Личная база — рядом, в своей папке, без сети. Создаётся сама при первом открытии
const personal = new Vault(path.join(dir, 'personal'), () => {}, { network: false })
const pick = (scope) => (scope === 'personal' ? personal : vault)

const api = {
  open: async (params) => {
    const info = await vault.open(params && params.invite)
    await personal.open()
    return info
  },
  info: async () => ({ ...vault.info(), accepted: await vault.accepted() }),
  // params.scope: 'shared' (по умолчанию) или 'personal'
  put: (params) => pick(params && params.scope).put(params),
  list: async () => {
    const tag = (scope) => (e) => ({ ...e, scope })
    const all = [...(await vault.list()).map(tag('shared')), ...(await personal.list()).map(tag('personal'))]
    return all.sort((a, b) => a.title.localeCompare(b.title))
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
