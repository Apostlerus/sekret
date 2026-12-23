import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Heading } from '../Text/Text'
import s from './Dialog.module.css'

// Диалог поверх окна. Закрывается по Esc и по щелчку мимо. Лежит в конце страницы, а не там, где кнопка: иначе, когда строка
// записи переезжает в списке (чужая правка, избранное), браузер убирает её открытый диалог с экрана
export function Dialog({ title, children, onClose, wide = false }: { title: ReactNode; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Содержимое — после открытия: в закрытом диалоге autoFocus не срабатывает, и браузер ставил бы курсор на первое попавшееся
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    setReady(true)
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className={wide ? `${s.root} ${s.wide}` : s.root}
      data-wide={wide || undefined}
      onCancel={(e) => {
        // Esc в окне, открытом поверх этого, всплывает сюда по дереву React: закрываем только верхнее
        if (e.target !== ref.current) return
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className={s.body}>
        <Heading level={2}>{title}</Heading>
        {ready && children}
      </div>
    </dialog>,
    document.body
  )
}

// Кнопки внизу диалога, справа
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={s.actions}>{children}</div>
}
