import { useEffect, useRef, type ReactNode } from 'react'
import { Heading } from '../Text/Text'
import s from './Dialog.module.css'

// Диалог поверх окна. Закрывается по Esc и по щелчку мимо
export function Dialog({ title, children, onClose }: { title: ReactNode; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className={s.root}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className={s.body}>
        <Heading level={2}>{title}</Heading>
        {children}
      </div>
    </dialog>
  )
}

// Кнопки внизу диалога, справа
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={s.actions}>{children}</div>
}
