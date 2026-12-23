import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../lib/cx'
import { ChevronIcon } from '../icons'
import s from './Choice.module.css'

export interface ChoiceProps extends Omit<ComponentProps<'button'>, 'title'> {
  icon: ReactNode
  title: string
  // Одной строкой: кому это подходит
  note: string
}

// Крупная кнопка-ответ на вопрос: значок, ответ и пояснение под ним. Ставят столбиком, по одному ответу на строку
export function Choice({ icon, title, note, className, ...rest }: ChoiceProps) {
  return (
    <button type="button" className={cx(s.root, className)} {...rest}>
      <span className={s.icon}>{icon}</span>
      <span className={s.text}>
        <span className={s.title}>{title}</span>
        <span className={s.note}>{note}</span>
      </span>
      <span className={s.go}>
        <ChevronIcon />
      </span>
    </button>
  )
}
