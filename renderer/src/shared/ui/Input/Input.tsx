import { useState, type ComponentProps, type ReactNode } from 'react'
import { t } from '@/shared/i18n'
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
// extra — ещё одна кнопка внутри поля, слева от глаза
export function PasswordInput({ extra, className, ...props }: Omit<InputProps, 'type' | 'action'> & { extra?: ReactNode }) {
  const [shown, setShown] = useState(false)
  return (
    <Input
      {...props}
      className={cx(!!extra && s.wide, className)}
      type={shown ? 'text' : 'password'}
      autoComplete="new-password"
      spellCheck={false}
      mono={shown}
      action={
        <>
          {extra}
          <IconButton size="s" label={shown ? t('Скрыть пароль') : t('Показать пароль')} aria-pressed={shown} onClick={() => setShown(!shown)} data-role="eye">
            {shown ? <EyeOffIcon /> : <EyeIcon />}
          </IconButton>
        </>
      }
    />
  )
}

// Поле в несколько строк
export function TextArea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cx(s.input, s.area, className)} {...rest} />
}

// Галочка с подписью
export function Checkbox({ label, className, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode }) {
  return (
    <label className={cx(s.check, className)}>
      <input type="checkbox" {...rest} />
      {label}
    </label>
  )
}

// Ползунок
export function Range({ className, ...rest }: Omit<ComponentProps<'input'>, 'type'>) {
  return <input type="range" className={cx(s.range, className)} {...rest} />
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
