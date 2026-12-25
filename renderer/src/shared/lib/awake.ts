import { useSyncExternalStore } from 'react'
import { api } from '@/shared/api'

// Работают ли с окном сейчас: оно на экране и в фокусе. По этому замирает движение: в трее окно висит неделями и зря грузить
// процессор не должно. Одного фокуса мало: спрятанное окно может его не потерять, поэтому об уходе говорит и сама программа
let away = false
let watching = false
const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())

function subscribe(f: () => void) {
  if (!watching) {
    watching = true
    window.addEventListener('focus', () => {
      away = false
      tell()
    })
    window.addEventListener('blur', tell)
    api
      .onAway((now) => {
        away = now
        tell()
      })
      .catch(() => {})
  }
  subs.add(f)
  return () => void subs.delete(f)
}

export const useAwake = () => useSyncExternalStore(subscribe, () => !away && document.hasFocus())
