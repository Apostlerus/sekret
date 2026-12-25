// Проверка ядра на macOS и Linux без окна: так, как его запускает окно Tauri.
// Ядро получает третьим аргументом путь к сокету Unix, открывает его сервером, ответы пишет туда;
// запросы идут через stdin. Проверяем ping и создание сундука.
// Запуск (после npm ci и scripts/prepare.js — проверяем тот самый файл, что едет в установщик): node tools/core-smoke.mjs. Bare — из node_modules/bare-runtime-<система>.
// На Windows не годится: трубы, которые Node создаёт ребёнку, ядро на Bare там не читает (см. README).
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

if (process.platform === 'win32') {
  console.log('на Windows ядро проверяет tools/synctest')
  process.exit(0)
}

const root = path.join(import.meta.dirname, '..')
const bare = path.join(root, 'node_modules', `bare-runtime-${process.platform}-${process.arch}`, 'bin', 'bare')
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'sekret-smoke-'))
const sock = path.join(os.tmpdir(), `sekret-smoke-${process.pid}.sock`)

// npm ставит Bare без права на запуск
fs.chmodSync(bare, 0o755)

const core = spawn(bare, [path.join(root, 'dist-core', 'core.bundle'), data, sock], { stdio: ['pipe', 'ignore', 'inherit'] })
const fail = (text) => {
  console.error('ЯДРО НЕ ПРОШЛО: ' + text)
  core.kill()
  process.exit(1)
}
setTimeout(() => fail('нет ответа за 60 с'), 60000).unref()
core.on('exit', (code) => code !== 0 && fail('ядро вышло с кодом ' + code))

// Ядро создаёт сокет не сразу: подключаемся с повторами
let conn
for (let i = 0; i < 300 && !conn; i++) {
  conn = await new Promise((resolve) => {
    const c = net.createConnection(sock)
    c.once('connect', () => resolve(c))
    c.once('error', () => setTimeout(() => resolve(null), 50))
  })
}
if (!conn) fail('не подключились к сокету ' + sock)

const waiting = new Map()
let buf = ''
conn.on('data', (chunk) => {
  buf += chunk
  let i
  while ((i = buf.indexOf('\n')) >= 0) {
    const msg = JSON.parse(buf.slice(0, i))
    buf = buf.slice(i + 1)
    if (msg.id && waiting.has(msg.id)) waiting.get(msg.id)(msg)
  }
})
let next = 1
const call = (method, params) =>
  new Promise((resolve, reject) => {
    const id = next++
    waiting.set(id, (m) => (m.error ? reject(new Error(m.error)) : resolve(m.result)))
    core.stdin.write(JSON.stringify({ id, method, params }) + '\n')
  })

const pong = await call('ping')
if (pong !== 'pong') fail('ping вернул ' + JSON.stringify(pong))
const info = await call('open', { pin: '271828', name: 'smoke' })
if (!info || info.role !== 'admin' || info.waiting) fail('open вернул ' + JSON.stringify(info))
// Код приглашения: одноразовый, с ролью (blind-pairing, z32)
const invite = await call('invite', { role: 'member' })
if (!invite || invite.role !== 'member' || !(invite.code?.length > 50)) fail('invite вернул ' + JSON.stringify(invite))
// Пин-код: под замком записи не отдаются, после верного пин-кода — снова да (Argon2id и secretbox на этой системе)
await call('lock')
if (
  !(await call('list').then(
    () => false,
    () => true
  ))
)
  fail('под замком ядро отдало записи')
if ((await call('unlock', { pin: '000000' })).ok) fail('неверный пин-код принят')
if (!(await call('unlock', { pin: '271828' })).ok) fail('верный пин-код не принят')
await call('put', { scope: 'shared', title: 'Проверка', site: 'example.com', login: 'a', password: 'b' })
await call('put', { scope: 'personal', title: 'Личное', site: '', login: 'c', password: 'd' })
const list = await call('list')
if (list.length !== 2) fail('в списке ' + list.length + ' записей вместо 2')
console.log(`ядро на ${process.platform}-${process.arch}: ping, сундук с пин-кодом, замок, две записи (${list.map((e) => e.scope).join(', ')})`)

// Окно закрылось — ядро должно выйти само
conn.end()
core.stdin.end()
const code = await new Promise((resolve) => {
  core.removeAllListeners('exit')
  core.on('exit', resolve)
  setTimeout(() => resolve('не вышло за 10 с'), 10000).unref()
})
if (code !== 0) fail('после закрытия ядро: ' + code)
console.log('ЯДРО ПРОШЛО')
process.exit(0)
