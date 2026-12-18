import { useState, type ComponentProps, type ReactNode } from 'react'
import { IconButton } from '../Button/Button'
import { EyeIcon, EyeOffIcon } from '../icons'
import { cx } from '../lib/cx'
import s from './Input.module.css'

export interface InputProps extends ComponentProps<'input'> {
  // Значок внутри поля слева (поиск)
  icon?: ReactNode
  // Кнопка внутри поля справа
  action?: ReactNode
  mono?: boolean
}

// Поле ввода
export function Input({ icon, action, mono, className, ...rest }: InputProps) {
  return (
    <span className={cx(s.wrap, className)}>
      {icon && <span className={s.icon}>{icon}</span>}
      <input className={cx(s.input, !!icon && s.withIcon, !!action && s.withAction, mono && s.mono)} {...rest} />
      {action && <span className={s.action}>{action}</span>}
    </span>
  )
}

// Поле пароля: точками, глаз справа показывает и прячет пароль
export function PasswordInput(props: Omit<InputProps, 'type' | 'action'>) {
  const [shown, setShown] = useState(false)
  return (
    <Input
      {...props}
      type={shown ? 'text' : 'password'}
      autoComplete="new-password"
      spellCheck={false}
      mono={shown}
      action={
        <IconButton size="s" label={shown ? 'Скрыть пароль' : 'Показать пароль'} aria-pressed={shown} onClick={() => setShown(!shown)} data-role="eye">
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </IconButton>
      }
    />
  )
}

// Поле в несколько строк
export function TextArea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cx(s.input, s.area, className)} {...rest} />
}

export interface SelectProps extends ComponentProps<'select'> {
  options: { value: string; label: string }[]
}

// Выбор из списка
export function Select({ options, className, ...rest }: SelectProps) {
  return (
    <select className={cx(s.input, s.select, className)} {...rest}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
