import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import s from './Toast.module.css'

const ToastContext = createContext<(text: string) => void>(() => {})

// Короткое сообщение внизу окна: «Пароль в буфере обмена»
export function ToastProvider({ children }: { children: ReactNode }) {
  const [text, setText] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const show = useCallback((next: string) => {
    setText(next)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setText(null), 1800)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={s.root} data-on={text !== null} role="status" aria-live="polite">
        {text}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
