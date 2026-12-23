import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../lib/cx'
import s from './Button.module.css'

export interface ButtonProps extends ComponentProps<'button'> {
  // primary — главное действие; soft — второстепенное; ghost — без заливки; danger — опасное, в окне, где его подтверждают;
  // risky — открывает такое окно: красный только текст, чтобы ряд таких кнопок не кричал
  variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'risky'
  size?: 's' | 'm' | 'l'
  // Во всю ширину родителя
  block?: boolean
  icon?: ReactNode
}

// Кнопка с подписью и, по желанию, значком слева
export function Button({ variant = 'soft', size = 'm', block = false, icon, type = 'button', className, children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={cx(s.root, s[variant], s[size], block && s.block, className)} {...rest}>
      {icon}
      {children !== undefined && <span>{children}</span>}
    </button>
  )
}

export interface IconButtonProps extends ComponentProps<'button'> {
  // Подпись для подсказки и для экранного диктора: у кнопки-значка нет текста
  label: string
  size?: 's' | 'm'
}

// Кнопка-значок без подписи
export function IconButton({ label, size = 'm', type = 'button', className, ...rest }: IconButtonProps) {
  return <button type={type} title={label} aria-label={label} className={cx(s.icon, s[size], className)} {...rest} />
}
