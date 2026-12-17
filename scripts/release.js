// Выпуск новой версии. Как в Kot: одна команда, текст «что нового» — по желанию.
//
//   npm run release                    собрать версию из package.json и выложить
//   npm run release -- "Что нового"    то же, с текстом для людей (его покажет плашка в программе)
//
// Что делает:
//   1. Переносит версию из package.json в src-tauri/tauri.conf.json и src-tauri/Cargo.toml.
//   2. Собирает установщик (npm run build), подписывает его ключом выпуска.
//   3. Пишет latest.json и создаёт выпуск v<версия> на GitHub: установщик, подпись, latest.json.
// Программа смотрит в releases/latest/download/latest.json (src-tauri/tauri.conf.json, plugins.updater).
//
// Ключ выпуска лежит вне проекта: %USERPROFILE%\sekret-release\release.key (другая папка —
// SEKRET_RELEASE_DIR). Без него выпускать обновления нельзя, а с ним — может кто угодно: копию хранить
// отдельно. Пароль ключа, если он есть, — в переменной TAURI_SIGNING_PRIVATE_KEY_PASSWORD.
//
// Перед выпуском всё закоммичено и залито в origin/main: выпуск ставит метку на этот коммит.
const { spawnSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const REPO = 'Apostlerus/sekret'
const DIR = path.resolve(process.env.SEKRET_RELEASE_DIR || path.join(os.homedir(), 'sekret-release'))
const KEY = path.join(DIR, 'release.key')
const notes = process.argv.slice(2).join(' ').trim()

const fail = (text) => {
  console.error('Не выпущено: ' + text)
  process.exit(1)
}
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', shell: process.platform === 'win32' && cmd === 'npm', ...opts })
  if (r.error) throw r.error
  return r
}
const git = (...args) => run('git', args).stdout.trim()

// gh на этой машине есть только в WSL: тогда зовём его через wsl.exe, а пути переводим в /mnt/<диск>/…
const hasGh = run('where', ['gh']).status === 0
const wslPath = (p) => p.replace(/^([A-Za-z]):\\/, (_, d) => '/mnt/' + d.toLowerCase() + '/').replace(/\\/g, '/')
function gh(args, opts = {}) {
  if (hasGh) return run('gh', args, opts)
  return run('wsl.exe', ['-d', process.env.SEKRET_WSL || 'Ubuntu-22.04', '--cd', wslPath(ROOT), '--', 'gh', ...args.map((a) => (/^[A-Za-z]:\\/.test(a) ? wslPath(a) : a))], opts)
}

// 1. Проверки до долгой сборки
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const version = pkg.version
const tag = 'v' + version
if (!fs.existsSync(KEY)) fail('нет ключа выпуска ' + KEY + '. Создать: cargo tauri signer generate -w "' + KEY + '"')
if (git('status', '--porcelain') !== '') fail('есть незакоммиченные изменения')
run('git', ['fetch', '-q', 'origin'])
if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) fail('коммит не совпадает с origin/main: залейте main или переключитесь на неё')
if (gh(['release', 'view', tag, '--repo', REPO]).status === 0) fail(`выпуск ${tag} уже есть: поднимите версию в package.json`)

// 2. Версия во все три места. Если что-то поменялось — это надо закоммитить, и выпуск ставим после
const conf = path.join(ROOT, 'src-tauri', 'tauri.conf.json')
const cargo = path.join(ROOT, 'src-tauri', 'Cargo.toml')
const confText = fs.readFileSync(conf, 'utf8')
const cargoText = fs.readFileSync(cargo, 'utf8')
const confNext = confText.replace(/"version": "[^"]+"/, `"version": "${version}"`)
const cargoNext = cargoText.replace(/^version = "[^"]+"/m, `version = "${version}"`)
if (confNext !== confText || cargoNext !== cargoText) {
  fs.writeFileSync(conf, confNext)
  fs.writeFileSync(cargo, cargoNext)
  fail(`версия ${version} перенесена в tauri.conf.json и Cargo.toml — закоммитьте, залейте и запустите выпуск снова`)
}

// 3. Сборка с подписью
console.log(`Собираю ${version}…`)
const env = { ...process.env, TAURI_SIGNING_PRIVATE_KEY: fs.readFileSync(KEY, 'utf8').trim() }
if (env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD === undefined) env.TAURI_SIGNING_PRIVATE_KEY_PASSWORD = ''
const build = run('npm', ['run', 'build'], { env, stdio: 'inherit' })
if (build.status !== 0) fail('сборка упала')

const nsis = path.join(ROOT, 'src-tauri', 'target', 'release', 'bundle', 'nsis')
const setup = `Sekret_${version}_x64-setup.exe`
const exe = path.join(nsis, setup)
if (!fs.existsSync(exe) || !fs.existsSync(exe + '.sig')) fail('нет установщика или подписи в ' + nsis)

// 4. latest.json и выпуск
const latest = {
  version,
  notes,
  pub_date: new Date().toISOString(),
  platforms: {
    'windows-x86_64': {
      signature: fs.readFileSync(exe + '.sig', 'utf8').trim(),
      url: `https://github.com/${REPO}/releases/download/${tag}/${setup}`
    }
  }
}
const latestFile = path.join(nsis, 'latest.json')
fs.writeFileSync(latestFile, JSON.stringify(latest, null, 2))

const created = gh(
  ['release', 'create', tag, exe, exe + '.sig', latestFile, '--repo', REPO, '--target', 'main', '--title', `Секретница ${version}`, '--notes', notes || `Версия ${version}`],
  { stdio: 'inherit' }
)
if (created.status !== 0) fail('GitHub не принял выпуск')
console.log(`Выпущено: https://github.com/${REPO}/releases/tag/${tag} (${(fs.statSync(exe).size / 1048576).toFixed(1)} МБ)`)
