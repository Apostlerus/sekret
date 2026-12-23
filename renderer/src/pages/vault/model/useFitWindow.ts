import { useEffect } from 'react'
import { api } from '@/shared/api'

// При такой ширине шапка и форма новой записи помещаются в одну строку
const WIDTH = 920
// Сколько следить после открытия: плашки и заявки приходят чуть позже записей
const SETTLE = 2000

const frame = () => new Promise((resolve) => setTimeout(resolve, 50))
const height = () => document.documentElement.scrollHeight

// Сундук открылся — окно вырастает под записи, чтобы не было полос прокрутки (границы — в src-tauri/src/fit.rs).
// Дальше размер не трогаем: добавили запись или сменили вкладку — окно не прыгает
export function useFitWindow(ready: boolean) {
  // Окно было ужато до формы пин-кода: возвращаем ему размер сразу, не дожидаясь записей
  useEffect(() => {
    api.fitWindow(WIDTH, 0).catch(() => {})
  }, [])
  useEffect(() => {
    if (!ready) return
    let live = true
    let asked = 0
    const fit = async () => {
      const need = height()
      if (!live || need <= asked) return
      asked = need
      await api.fitWindow(WIDTH, need)
    }
    const run = async () => {
      // Сначала ширина: от неё зависит, сколько строк займёт содержимое
      await api.fitWindow(WIDTH, 0)
      const until = Date.now() + SETTLE
      while (live && Date.now() < until) {
        await frame()
        await fit()
      }
    }
    run().catch(() => {})
    return () => {
      live = false
    }
  }, [ready])
}
