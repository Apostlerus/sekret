import { useLayoutEffect, useRef, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../lib/cx'
import s from './ContextMenu.module.css'

// Где открыть. keys — позвали с клавиатуры: сразу выбран первый пункт
export interface MenuPoint {
  x: number
  y: number
  keys?: boolean
}

// От края окна
const GAP = 4

// Меню по правой кнопке. Это <dialog>: Esc, щелчок мимо и тишина для клавиш окна достаются даром, а окно подрастает,
// если меню выше него (shared/lib/fitWindow.ts). Новое место — новый key: меню ставится один раз
export function ContextMenu({ at, label, children, onClose }: { at: MenuPoint; label: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const d = ref.current!
    d.showModal()
    const place = () => {
      const { width, height } = d.getBoundingClientRect()
      // Не помещается вниз — открывается вверх, не помещается никуда — у края
      const down = at.y + height + GAP <= innerHeight
      const top = down ? at.y : at.y - height >= GAP ? at.y - height : innerHeight - height - GAP
      d.style.left = Math.max(GAP, Math.min(at.x, innerWidth - width - GAP)) + 'px'
      d.style.top = Math.max(GAP, top) + 'px'
    }
    place()
    if (at.keys) panel.current!.querySelector('button')?.focus()
    else panel.current!.focus()
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('resize', place)
      // Курсор возвращается туда, где был: обычно в поиск
      d.close()
    }
  }, [])

  const onKeyDown = (e: KeyboardEvent) => {
    const items = [...panel.current!.querySelectorAll('button')]
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = {
      ArrowDown: (i + 1) % items.length,
      ArrowUp: i <= 0 ? items.length - 1 : i - 1,
      Home: 0,
      End: items.length - 1
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    items[next].focus()
  }

  return createPortal(
    <dialog
      ref={ref}
      className={s.root}
      data-menu
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={() => onClose()}
      onContextMenu={(e) => {
        e.preventDefault()
        if (e.target !== ref.current) return
        // Правая кнопка мимо меню — сразу меню того, что под мышью
        onClose()
        ref.current!.close()
        document
          .elementFromPoint(e.clientX, e.clientY)
          ?.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: e.clientX, clientY: e.clientY }))
      }}
    >
      <div ref={panel} className={s.panel} role="menu" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
        {children}
      </div>
    </dialog>,
    document.body
  )
}

export interface MenuItemProps extends ComponentProps<'button'> {
  icon: ReactNode
  // Клавиши того же действия
  hint?: string
  // Красным: удаление
  risky?: boolean
}

export function MenuItem({ icon, hint, risky = false, children, ...rest }: MenuItemProps) {
  return (
    <button type="button" role="menuitem" className={cx(s.item, risky && s.risky)} {...rest}>
      {icon}
      <span className={s.name}>{children}</span>
      {hint && <kbd className={s.hint}>{hint}</kbd>}
    </button>
  )
}

// Черта между группами пунктов
export const MenuLine = () => <hr className={s.line} />
