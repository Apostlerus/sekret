import { useEffect, useRef } from 'react'
import { api } from '@/shared/api'
import { mod } from '@/shared/lib'

const focus = (selector: string) => {
  const field = document.querySelector<HTMLInputElement>(selector)
  field?.focus()
  field?.select()
}
const toSearch = () => focus('input[name="search"]')

// Клавиши окна: Ctrl+F — поиск, Ctrl+N — новая запись, Ctrl+L — запереть. По месту клавиши (code), а не по букве:
// в русской раскладке работают так же. Курсор сразу в поиске: открыли — и можно печатать
export function usePageKeys(onLock: () => void) {
  const lock = useRef(onLock)
  lock.current = onLock
  useEffect(() => {
    toSearch()
    const onKey = (e: KeyboardEvent) => {
      if (!mod(e) || e.shiftKey || e.altKey) return
      if (e.code === 'KeyL') {
        e.preventDefault()
        return lock.current()
      }
      if (e.code !== 'KeyF' && e.code !== 'KeyN') return
      e.preventDefault()
      if (document.querySelector('dialog[open]')) return
      if (e.code === 'KeyF') toSearch()
      else focus('form[data-role="add"] input[name="site"]')
    }
    window.addEventListener('keydown', onKey)
    let alive = true
    let off = () => {}
    api.onHotkey(() => !document.querySelector('dialog[open]') && toSearch()).then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    return () => {
      alive = false
      off()
      window.removeEventListener('keydown', onKey)
    }
  }, [])
}
