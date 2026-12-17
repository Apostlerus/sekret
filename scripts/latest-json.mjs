// latest.json для обновлений: по одной строке на систему, из файлов черновика выпуска на GitHub.
// Его читает программа (src-tauri/tauri.conf.json, plugins.updater) по адресу releases/latest/download/latest.json.
//
// Вызывает сборка в GitHub Actions (.github/workflows/build.yml), шаг publish: к этому времени три сборки
// уже выложили в черновик установщики и подписи (.sig). Пишет latest.json в текущую папку.
//   node scripts/latest-json.mjs v0.0.5
// Нужны gh и переменная GH_TOKEN; репозиторий — GITHUB_REPOSITORY или Apostlerus/sekret.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const tag = process.argv[2]
if (!tag?.startsWith('v')) throw new Error('нужна метка выпуска: v<версия>')
const repo = process.env.GITHUB_REPOSITORY || 'Apostlerus/sekret'
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' })

const release = JSON.parse(gh('api', `repos/${repo}/releases?per_page=30`)).find((r) => r.tag_name === tag)
if (!release) throw new Error('нет выпуска ' + tag)

// Чем обновляется каждая система: установщик NSIS, архив .app, AppImage
const KINDS = [
  { platform: 'windows-x86_64', suffix: '-setup.exe' },
  { platform: 'darwin-aarch64', suffix: '.app.tar.gz' },
  { platform: 'linux-x86_64', suffix: '.AppImage' }
]

const platforms = {}
for (const { platform, suffix } of KINDS) {
  const file = release.assets.find((a) => a.name.endsWith(suffix))
  const sig = release.assets.find((a) => a.name === file?.name + '.sig')
  if (!file || !sig) throw new Error(`для ${platform} нет файла *${suffix} или его подписи`)
  // Подпись — текст; черновик скачивается только через API
  const signature = gh('api', '-H', 'Accept: application/octet-stream', `repos/${repo}/releases/assets/${sig.id}`).trim()
  // Адрес — как он будет после публикации (у черновика ссылки временные)
  platforms[platform] = { signature, url: `https://github.com/${repo}/releases/download/${tag}/${encodeURIComponent(file.name)}` }
}

const latest = { version: tag.slice(1), notes: release.body || '', pub_date: new Date().toISOString(), platforms }
fs.writeFileSync('latest.json', JSON.stringify(latest, null, 2))
console.log('latest.json: ' + Object.keys(platforms).join(', '))
