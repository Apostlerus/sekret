import type React from 'react'
import { cx } from '../lib/cx'
import s from './Tabs.module.css'

export interface TabsProps<T extends string> {
  value: T
  onChange: (value: T) => void
  tabs: { value: T; label: string; count?: number; icon?: React.ReactNode; title?: string }[]
  label: string
  // В конце ряда: например, кнопка «+» для своих вкладок
  extra?: React.ReactNode
}

// Вкладки над списком
export function Tabs<T extends string>({ value, onChange, tabs, label, extra }: TabsProps<T>) {
  return (
    <div className={s.root} role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          data-tab={t.value}
          title={t.title}
          className={cx(s.tab, t.value === value && s.on)}
          onClick={() => onChange(t.value)}
        >
          {t.label}
          {t.icon}
          {t.count ? <span className={s.count}>{t.count}</span> : null}
        </button>
      ))}
      {extra}
    </div>
  )
}
