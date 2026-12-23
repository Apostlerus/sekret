// Пересобрать значки Windows из тех же SVG, что у окна входа: node scripts/windows-icons.mjs
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const input = 'renderer/src/shared/ui/Logo/skins'
const output = 'src-tauri/icons'
const work = 'src-tauri/target/windows-icons'
mkdirSync(output + '/windows', { recursive: true })
for (const file of readdirSync(input).filter((f) => f.endsWith('.svg'))) {
  const skin = file.slice(0, -4)
  execFileSync('cargo', ['tauri', 'icon', input + '/' + file, '-o', work])
  const dest = skin === 'wood' ? 'icon.ico' : 'windows/' + skin + '.ico'
  copyFileSync(work + '/icon.ico', output + '/' + dest)
}
