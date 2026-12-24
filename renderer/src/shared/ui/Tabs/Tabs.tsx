import type React from 'react'
import { cx } from '../lib/cx'
import type { MenuPoint } from '../Menu/ContextMenu'
import s from './Tabs.module.css'

export interface Tab<T extends string> {
  value: T
  label: string
  count?: number
  icon?: React.ReactNode
  title?: string
  // Правая кнопка или клавиша меню: где открыть меню этой вкладки
  onMenu?: (at: MenuPoint) => void
  // Меню открыто: видно, о какой оно вкладке
  marked?: boolean
}

export interface TabsProps<T extends string> {
  value: T
  onChange: (value: T) => void
  tabs: Tab<T>[]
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
          aria-haspopup={t.onMenu && 'menu'}
          className={cx(s.tab, t.value === value && s.on, t.marked && s.marked)}
          onClick={() => onChange(t.value)}
          onMouseDown={(e) => {
            // Курсор остаётся в поиске, как и у строк списка
            if (e.button === 2 && t.onMenu) e.preventDefault()
          }}
          onContextMenu={(e) => {
            if (!t.onMenu) return
            e.preventDefault()
            // Под вкладкой, а не под мышью: видно, о каком сундуке меню. Мышь — 2 или Ctrl+щелчок на Mac, остальное — клавиатура
            const tab = e.currentTarget.getBoundingClientRect()
            t.onMenu({ x: tab.left, y: tab.bottom, keys: e.button !== 2 && !e.ctrlKey })
          }}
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
