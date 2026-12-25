import { useSyncExternalStore } from 'react'

// Новогоднее украшение: само появляется 23 декабря и пропадает 10 января, по часам компьютера.
// Ложится поверх любого скина и ничего в нём не меняет. Выключатель — в «Настройках», запоминается на этом устройстве

const KEY = 'sekret.festive'
const subs = new Set<() => void>()
// Витрина может подставить свой день (kit.html?today=2026-12-31)
let fixed: Date | null = null
const today = () => fixed ?? new Date()

export function setToday(date: Date | null) {
  fixed = date
  tell()
}

export type Season = 'before' | 'after' | null

// before — до Нового года, after — после, null — не сезон
export function season(date = today()): Season {
  const month = date.getMonth()
  const day = date.getDate()
  if (month === 11 && day >= 23) return 'before'
  if (month === 0 && day < 10) return 'after'
  return null
}

export const festiveAllowed = () => localStorage.getItem(KEY) !== '0'

export function setFestiveAllowed(on: boolean) {
  localStorage.setItem(KEY, on ? '1' : '0')
  tell()
}

const now = (): Season => (festiveAllowed() ? season() : null)
const tell = () => subs.forEach((f) => f())

function subscribe(f: () => void) {
  subs.add(f)
  // Окно неделями висит в трее: день сверяем раз в минуту
  const timer = setInterval(f, 60_000)
  return () => {
    subs.delete(f)
    clearInterval(timer)
  }
}

export const useFestive = () => useSyncExternalStore(subscribe, now)

function onFocus(f: () => void) {
  window.addEventListener('focus', f)
  window.addEventListener('blur', f)
  return () => {
    window.removeEventListener('focus', f)
    window.removeEventListener('blur', f)
  }
}

// Огни и снег движутся, только пока с окном работают: в трее оно висит неделями и зря грузить процессор не должно
export const useAwake = () => useSyncExternalStore(onFocus, () => document.hasFocus())
