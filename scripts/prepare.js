// Готовит ядро к упаковке в установщик Tauri:
//   dist-core/                 package.json, core/*.js и node_modules только из dependencies,
//                              нативные сборки (prebuilds) — только под эту систему
//   src-tauri/binaries/        Bare под именем sekret-core-<цель Rust>: так его кладёт externalBin
// Запуск: npm run prepare:core (его же вызывает npm run build)
const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const out = path.join(root, 'dist-core')
const platform = process.platform + '-' + process.arch

fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(path.join(out, 'core'), { recursive: true })

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify({ name: pkg.name, version: pkg.version, imports: pkg.imports }, null, 2))
for (const f of fs.readdirSync(path.join(root, 'core'))) {
  if (f.endsWith('.js')) fs.copyFileSync(path.join(root, 'core', f), path.join(out, 'core', f))
}

// Какие пакеты нужны ядру: всё дерево dependencies без devDependencies
const listed = execSync('npm ls --omit=dev --all --parseable', { cwd: root, encoding: 'utf8' })
  .split(/\r?\n/)
  .map((p) => p.trim())
  .filter((p) => p && path.resolve(p) !== path.resolve(root))

const SKIP_DIRS = new Set(['test', 'tests', 'example', 'examples', 'docs', 'bench', '.github'])
const SKIP_FILES = /\.(md|markdown|ts|map|txt)$|^(LICENSE|NOTICE|CHANGELOG)/i

let bytes = 0
let files = 0
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue // вложенные пакеты придут своей строкой из npm ls
    const s = path.join(src, entry.name)
    const d = path.join(dst, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      // prebuilds/<система>: оставляем только свою
      if (path.basename(src) === 'prebuilds' && entry.name !== platform) continue
      copyDir(s, d)
    } else {
      if (SKIP_FILES.test(entry.name)) continue
      // Под Bare нужна сборка .bare; .node — для Node, ядру не нужна
      if (entry.name.endsWith('.node')) continue
      fs.copyFileSync(s, d)
      bytes += fs.statSync(s).size
      files++
    }
  }
}
for (const p of listed) copyDir(p, path.join(out, path.relative(root, p)))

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

console.log('dist-core: пакетов ' + listed.length + ', файлов ' + files + ', ' + (bytes / 1048576).toFixed(1) + ' МБ')
console.log('Bare: ' + path.join('src-tauri', 'binaries', 'sekret-core-' + triple + exe) + ', ' + (fs.statSync(bare).size / 1048576).toFixed(1) + ' МБ')
