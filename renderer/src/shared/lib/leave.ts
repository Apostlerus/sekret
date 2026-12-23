import { useEffect } from 'react'
import { api } from '@/shared/api'

// «Позвали, скопировали, вернулись»: окно, открытое общими клавишами (src-tauri/src/hotkey.rs), после копирования само уходит
// с экрана. Выбор в «Настройках», хранится на этом устройстве, по умолчанию выключено
const KEY = 'sekret.leaveAfterCopy'
export const leaveAfterCopy = () => localStorage.getItem(KEY) === '1'
export const setLeaveAfterCopy = (on: boolean) => localStorage.setItem(KEY, on ? '1' : '0')

// Окно позвали клавишами, и с тех пор из него не выходили. Открыли иначе или ушли и вернулись сами — остаётся на месте
let called = false

export function useCalled() {
  useEffect(() => {
    let alive = true
    let off = () => {}
    // Фокус может мигнуть, пока окно показывается: ушли — это если он не вернулся
    let timer = 0
    const left = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => !document.hasFocus() && (called = false), 300)
    }
    window.addEventListener('blur', left)
    api.onHotkey((now) => now && (called = true)).then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    return () => {
      alive = false
      off()
      clearTimeout(timer)
      window.removeEventListener('blur', left)
    }
  }, [])
}

export async function leave() {
  if (!called || !leaveAfterCopy()) return
  called = false
  await api.leaveWindow()
}
