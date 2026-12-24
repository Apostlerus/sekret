import { useEffect, useRef, useState } from 'react'
import type { Entry } from '@/shared/api'
import { mod } from '@/shared/lib'
import type { MenuPoint } from '@/shared/ui'
import { useEntryActions } from './useEntryActions'

export const keyOf = (e: Entry) => e.scope + e.id

const searchOf = (on: EventTarget | null) => (on instanceof HTMLInputElement && on.name === 'search' ? on : null)
// Клавиши списка работают из поиска и когда курсор нигде не стоит: в формах, на кнопках и в диалогах клавиши обычные
const free = (on: EventTarget | null) => (!(on instanceof HTMLElement) || on === document.body || !!searchOf(on)) && !document.querySelector('dialog[open]')

// Стрелки выбирают строку, Enter копирует пароль, Shift+Enter — логин, Alt+Enter — код 2FA, Ctrl+Enter открывает сайт,
// Delete спрашивает об удалении, клавиша меню (или Shift+F10) открывает меню записи
export function useRowKeys(shown: Entry[], query: string, on: { remove: (e: Entry) => void; menu: (e: Entry, at: MenuPoint) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const actions = useEntryActions()
  // Ищут — выбрана лучшая находка; стёрли поиск — ничего
  useEffect(() => setPicked(null), [query])
  const at = shown.findIndex((e) => keyOf(e) === picked)
  const index = at >= 0 ? at : query.trim() && shown.length > 0 ? 0 : -1

  const onKey = (ev: KeyboardEvent) => {
    if (!free(ev.target) || ev.isComposing || shown.length === 0) return
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      const next = index < 0 ? 0 : index + (ev.key === 'ArrowDown' ? 1 : -1)
      setPicked(keyOf(shown[Math.max(0, Math.min(shown.length - 1, next))]))
      return
    }
    if (index < 0 || ev.repeat) return
    const entry = shown[index]
    if (ev.key === 'Enter') {
      ev.preventDefault()
      if (mod(ev)) actions.site(entry)
      else if (ev.shiftKey) actions.login(entry)
      else if (ev.altKey) actions.code(entry)
      else actions.password(entry)
    } else if (ev.key === 'Delete' && !ev.shiftKey && !ev.altKey && !mod(ev)) {
      // В поиске есть что стирать справа от курсора — это правка поиска
      const field = searchOf(ev.target)
      if (field && field.selectionStart !== field.value.length) return
      ev.preventDefault()
      on.remove(entry)
    }
  }
  // Правая кнопка приходит от мыши (2) или Ctrl+щелчка на Mac, остальное — с клавиатуры, и мышь тут ни при чём
  const onMenu = (ev: MouseEvent) => {
    if (ev.button === 2 || ev.ctrlKey || index < 0 || !free(ev.target)) return
    const row = document.querySelector('[data-selected]')?.getBoundingClientRect()
    if (!row) return
    ev.preventDefault()
    on.menu(shown[index], { x: row.left + 24, y: row.bottom - 8, keys: true })
  }
  const latest = useRef({ onKey, onMenu })
  latest.current = { onKey, onMenu }
  useEffect(() => {
    const key = (ev: KeyboardEvent) => latest.current.onKey(ev)
    const menu = (ev: MouseEvent) => latest.current.onMenu(ev)
    window.addEventListener('keydown', key)
    window.addEventListener('contextmenu', menu)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('contextmenu', menu)
    }
  }, [])

  return { selected: index >= 0 ? keyOf(shown[index]) : null, select: (e: Entry) => setPicked(keyOf(e)) }
}
