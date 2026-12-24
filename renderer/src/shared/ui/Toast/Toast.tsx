import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import s from './Toast.module.css'

// Кнопка в сообщении: «Вернуть»
export interface ToastAction {
  label: string
  run: () => void
}
type Show = (text: string | null, action?: ToastAction) => void

const ToastContext = createContext<Show>(() => {})

// Сколько висит: с кнопкой дольше, на неё надо успеть нажать
const SHORT = 1800
const LONG = 6000
// Гаснет вместе с текстом: без него остался бы пустой кружок
const FADE = 300

// Короткое сообщение внизу окна: «Пароль в буфере обмена». null убирает его сразу
export function ToastProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<{ text: string; action?: ToastAction; off?: boolean } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const show = useCallback<Show>((text, action) => {
    if (timer.current) clearTimeout(timer.current)
    setNow(text === null ? null : { text, action })
    if (text === null) return
    const hide = () => {
      setNow({ text, action, off: true })
      timer.current = setTimeout(() => setNow(null), FADE)
    }
    timer.current = setTimeout(hide, action ? LONG : SHORT)
  }, [])
  const action = now?.action
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={s.root} data-on={!!now && !now.off} role="status" aria-live="polite">
        {now?.text}
        {action && (
          <button
            type="button"
            className={s.action}
            data-role="toast-action"
            onClick={() => {
              show(null)
              action.run()
            }}
          >
            {action.label}
          </button>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
