// Выпуск новой версии. Как в Kot: одна команда, текст «что нового» — по желанию.
//
//   npm run release                                   выпустить версию из package.json
//   npm run release -- "Что нового" "What's new"      то же, с текстом для людей по-русски и по-английски:
//                                                     плашка в программе покажет его на языке окна
//
// Собирает не этот компьютер, а GitHub Actions (.github/workflows/build.yml): Windows, macOS и Ubuntu сразу.
// Скрипт только проверяет, что всё готово, и ставит метку v<версия> на текущий коммит main
// с текстом «что нового» в сообщении метки. Метка запускает сборку; минут через 15 выпуск появляется
// на GitHub вместе с latest.json, и программы его видят.
//
// Ключ подписи обновлений хранится в секрете репозитория TAURI_SIGNING_PRIVATE_KEY (содержимое
// %USERPROFILE%\sekret-release\release.key). Без него сборка выпуск не опубликует.
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const REPO = 'Apostlerus/sekret'
const [ru = '', en = '', ...extra] = process.argv.slice(2).map((s) => s.trim())

const fail = (text) => {
  console.error('Не выпущено: ' + text)
  process.exit(1)
}
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', ...opts })
  if (r.error) throw r.error
  return r
}
const git = (...args) => run('git', args).stdout.trim()

// gh на этой машине есть только в WSL: тогда зовём его через wsl.exe
const hasGh = run(process.platform === 'win32' ? 'where' : 'which', ['gh']).status === 0
const wslPath = (p) => p.replace(/^([A-Za-z]):\\/, (_, d) => '/mnt/' + d.toLowerCase() + '/').replace(/\\/g, '/')
function gh(args, opts = {}) {
  if (hasGh) return run('gh', args, opts)
  return run('wsl.exe', ['-d', process.env.SEKRET_WSL || 'Ubuntu-22.04', '--cd', wslPath(ROOT), '--', 'gh', ...args], opts)
}

// 1. Проверки
if (extra.length > 0) fail('текстов больше двух: каждый возьмите в кавычки')
if (!ru !== !en) fail('нужны оба текста, по-русски и по-английски: "Что нового" "What\'s new"')
if (/[а-яё]/i.test(en)) fail('второй текст — по-английски')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
const version = pkg.version
const tag = 'v' + version
if (git('status', '--porcelain') !== '') fail('есть незакоммиченные изменения')
run('git', ['fetch', '-q', '--tags', 'origin'])
if (git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) fail('коммит не совпадает с origin/main: залейте main или переключитесь на неё')
if (git('tag', '-l', tag) !== '') fail(`метка ${tag} уже есть: поднимите версию в package.json`)
const secrets = gh(['secret', 'list', '--repo', REPO])
if (secrets.status !== 0) fail('gh не прочитал секреты репозитория: ' + secrets.stderr.trim())
if (!/^TAURI_SIGNING_PRIVATE_KEY\s/m.test(secrets.stdout)) fail('в репозитории нет секрета TAURI_SIGNING_PRIVATE_KEY (см. README, «Обновления»)')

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

// 3. Метка с текстом «что нового» — она и запускает сборку. Английский — после черты: по ней его найдёт scripts/latest-json.mjs
if (run('git', ['tag', '-a', tag, '-m', `${ru || 'Версия ' + version}\n\n---\n\n**English**\n\n${en || 'Version ' + version}`]).status !== 0)
  fail('метка не поставилась')
// Заливаем тем же путём, что и gh: на этой машине доступ к GitHub настроен только в WSL
const pushed = hasGh
  ? run('git', ['push', 'origin', tag], { stdio: 'inherit' })
  : run('wsl.exe', ['-d', process.env.SEKRET_WSL || 'Ubuntu-22.04', '--cd', wslPath(ROOT), '--', 'git', 'push', 'origin', tag], { stdio: 'inherit' })
if (pushed.status !== 0) {
  run('git', ['tag', '-d', tag])
  fail('метка не ушла на GitHub')
}
console.log(`Метка ${tag} на GitHub. Сборка: https://github.com/${REPO}/actions/workflows/build.yml`)
console.log(`Выпуск появится, когда соберутся все три системы: https://github.com/${REPO}/releases/tag/${tag}`)
