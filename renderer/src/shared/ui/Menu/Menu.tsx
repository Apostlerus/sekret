import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconButton } from '../Button/Button'
import { MenuIcon } from '../icons'
import { cx } from '../lib/cx'
import s from './Menu.module.css'

// Меню редких действий: кнопка «⋯» и список под ней. Пункты живут и при закрытом меню: их диалоги открываются поверх окна
export function Menu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', away)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div ref={root} className={s.root}>
      <IconButton label={label} aria-expanded={open} onClick={() => setOpen(!open)} data-role="menu">
        <MenuIcon />
      </IconButton>
      <div ref={panel} className={cx(s.panel, !open && s.closed)} onClick={(e) => panel.current?.contains(e.target as Node) && setOpen(false)}>
        {children}
      </div>
    </div>
  )
}
