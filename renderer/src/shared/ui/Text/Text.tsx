import type { ComponentProps } from 'react'
import { cx } from '../lib/cx'
import s from './Text.module.css'

export interface TextProps extends ComponentProps<'span'> {
  tone?: 'default' | 'muted' | 'accent' | 'danger'
  size?: 's' | 'm' | 'l'
  mono?: boolean
  // Обрезать одной строкой с многоточием
  truncate?: boolean
}

export function Text({ tone = 'default', size = 'm', mono, truncate, className, ...rest }: TextProps) {
  return <span className={cx(s[tone], s[size], mono && s.mono, truncate && s.truncate, className)} {...rest} />
}

// Ссылка, которую открывает сам код (onClick): выглядит как ссылка, работает как кнопка
export function TextLink({ className, ...rest }: ComponentProps<'button'>) {
  return <button type="button" className={cx(s.link, className)} {...rest} />
}

export function Heading({ level = 1, className, ...rest }: ComponentProps<'h1'> & { level?: 1 | 2 | 3 }) {
  const Tag = `h${level}` as const
  return <Tag className={cx(s[`h${level}`], className)} {...rest} />
}
