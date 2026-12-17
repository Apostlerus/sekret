// Сборка окна: renderer/src -> renderer/dist. Tauri берёт готовую страницу из renderer/dist
// (src-tauri/tauri.conf.json, build.frontendDist), при разработке — с сервера Vite (devUrl).
//
// Код окна разложен по слоям Feature-Sliced Design, как в Kot; срезы импортируют друг друга через «@/»
// (это renderer/src). Страница renderer/kit.html — витрина UI kit со всеми скинами (npm run kit):
// в сборку приложения она не входит, собирается только index.html.
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Сборка всегда из папки проекта: CSS-модули берут корень из рабочей папки, а она бывает сетевым путём WSL
process.chdir(fileURLToPath(new URL('.', import.meta.url)))

export default defineConfig({
  root: fileURLToPath(new URL('./renderer', import.meta.url)),
  base: './',
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./renderer/src', import.meta.url)) }
  },
  css: {
    modules: {
      generateScopedName: '[name]_[local]_[hash:base64:4]'
    }
  },
  server: {
    port: 5183,
    strictPort: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  logLevel: 'warn'
})
