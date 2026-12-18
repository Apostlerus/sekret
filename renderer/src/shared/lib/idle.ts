import { useEffect, useRef } from 'react'

// Через сколько минут простоя блокировать: выбор в «Настройках», хранится на этом устройстве
export const LOCK_AFTER_OPTIONS = [1, 5, 15]
const KEY = 'sekret.lockAfter'

export function lockAfterMinutes(): number {
  const n = Number(localStorage.getItem(KEY))
  return Number.isFinite(n) && n > 0 ? n : 1
}

export function setLockAfterMinutes(minutes: number) {
  localStorage.setItem(KEY, String(minutes))
}

// Пока на экране то, что переписывают на бумагу, замок ждёт не меньше 15 минут
const HOLD_MINUTES = 15
let holds = 0
export function useHoldLock() {
  useEffect(() => {
    holds++
    return () => {
      holds--
    }
  }, [])
}

const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

// onIdle — когда в окне никто ничего не делал lockAfterMinutes() минут. Свёрнутое окно событий не получает:
// простой считается и там
export function useIdle(onIdle: () => void) {
  const last = useRef(Date.now())
  const cb = useRef(onIdle)
  cb.current = onIdle
  useEffect(() => {
    const touch = () => (last.current = Date.now())
    for (const e of ACTIVITY) window.addEventListener(e, touch, { passive: true })
    const timer = setInterval(() => {
      const minutes = holds > 0 ? Math.max(HOLD_MINUTES, lockAfterMinutes()) : lockAfterMinutes()
      if (Date.now() - last.current >= minutes * 60000) {
        last.current = Date.now()
        cb.current()
      }
    }, 1000)
    return () => {
      for (const e of ACTIVITY) window.removeEventListener(e, touch)
      clearInterval(timer)
    }
  }, [])
}
