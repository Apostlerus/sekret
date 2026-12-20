import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../lib/cx'
import s from './Surface.module.css'

// Карточка: поверхность скина с рамкой и тенью
export function Card({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cx(s.card, className)} {...rest} />
}

// Полоса во всю ширину окна сверху: шапка
export function Bar({ className, ...rest }: ComponentProps<'header'>) {
  return <header className={cx(s.bar, className)} {...rest} />
}

// Сообщение во всю ширину: обновление, ошибка
export function Banner({ title, children, action, tone = 'info' }: { title: ReactNode; children?: ReactNode; action?: ReactNode; tone?: 'info' | 'danger' }) {
  return (
    <div className={cx(s.banner, tone === 'danger' && s.bannerDanger)} role="status">
      <div className={s.bannerBody}>
        <div className={s.bannerTitle}>{title}</div>
        {children}
      </div>
      {action}
    </div>
  )
}

// Полоса прогресса. value и max — числа; без max полоса бежит, пока размер неизвестен
export function Progress({ value, max }: { value: number; max?: number | null }) {
  const known = !!max && max > 0
  return (
    <div className={s.progress} role="progressbar" aria-valuemin={0} aria-valuemax={known ? max! : undefined} aria-valuenow={known ? value : undefined}>
      <div className={cx(s.progressFill, !known && s.progressRun)} style={known ? { width: `${Math.min(100, (value / max!) * 100)}%` } : undefined} />
    </div>
  )
}

// Буква-плашка у записи; personal — другой цвет
export function LetterBadge({ text, personal = false }: { text: string; personal?: boolean }) {
  return <span className={cx(s.letter, personal && s.letterPersonal)}>{(text.trim()[0] || '?').toUpperCase()}</span>
}

// Небольшая пометка: «личное»
export function Tag({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'personal' | 'accent' | 'danger' }) {
  return <span className={cx(s.tag, s[`tag_${tone}`])}>{children}</span>
}
