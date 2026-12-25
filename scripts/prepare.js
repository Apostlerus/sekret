// Готовит ядро к упаковке в установщик Tauri:
//   dist-core/core.bundle      ядро и все его пакеты одним файлом. Раньше их было 581: на свежих файлах, после обновления,
//                              Windows проверяет каждый, и ядро отвечало через 3–5 секунд вместо 0,2
//   dist-core/node_modules/    нативные библиотеки (.bare) под эту систему: в общий файл их не положить
//   src-tauri/binaries/        Bare под именем sekret-core-<цель Rust>: так его кладёт externalBin
// Запуск: npm run prepare:core (его же вызывает npm run build)
const { execFileSync, execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const out = path.join(root, 'dist-core')
const platform = process.platform + '-' + process.arch
const size = (file) => (fs.statSync(file).size / 1048576).toFixed(1) + ' МБ'

fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const bundle = path.join(out, 'core.bundle')
const pack = path.join(root, 'node_modules', 'bare-pack', 'bin.js')
execFileSync(process.execPath, [pack, '--base', '.', '--host', platform, '--offload-addons', '--out', bundle, 'core/main.js'], { cwd: root, stdio: 'inherit' })
const addons = fs.readdirSync(out, { recursive: true }).filter((f) => f.endsWith('.bare'))
if (!addons.length) throw new Error('Рядом с ядром нет нативных библиотек')

// Bare рядом с программой
const triple = execSync('rustc -vV', { encoding: 'utf8' }).match(/host: (\S+)/)[1]
const exe = process.platform === 'win32' ? '.exe' : ''
const bare = path.join(root, 'node_modules', 'bare-runtime-' + platform, 'bin', 'bare' + exe)
const binDir = path.join(root, 'src-tauri', 'binaries')
fs.mkdirSync(binDir, { recursive: true })
const sidecar = path.join(binDir, 'sekret-core-' + triple + exe)
fs.copyFileSync(bare, sidecar)
// npm ставит Bare без права на запуск (на macOS и Linux это важно): даём его копии в программе
fs.chmodSync(sidecar, 0o755)

console.log('dist-core: core.bundle ' + size(bundle) + ', библиотек ' + addons.length)
console.log('Bare: ' + path.join('src-tauri', 'binaries', 'sekret-core-' + triple + exe) + ', ' + size(bare))
