import type { ReactNode } from 'react'
import type { VaultTab } from '@/shared/api'
import { cx, Text } from '@/shared/ui'
import s from './TabChips.module.css'

// В каких своих вкладках лежит запись: щелчок кладёт в вкладку и убирает из неё (как метки, можно в несколько).
// single — выбрать можно только одно: так выбирают среду. extra — в конце ряда
export function TabChips({
  tabs,
  value,
  onChange,
  label = 'Вкладки:',
  single = false,
  role = 'tab-chips',
  extra
}: {
  tabs: VaultTab[]
  value: string[]
  onChange: (ids: string[]) => void
  label?: string
  single?: boolean
  role?: string
  extra?: ReactNode
}) {
  if (tabs.length === 0 && !extra) return null
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : single ? [id] : [...value, id])
  return (
    <div className={s.root} data-role={role}>
      <Text tone="muted" size="s">
        {label}
      </Text>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className={cx(s.chip, value.includes(t.id) && s.on)}
          aria-pressed={value.includes(t.id)}
          data-chip={t.id}
          onClick={() => toggle(t.id)}
        >
          {t.name}
        </button>
      ))}
      {extra}
    </div>
  )
}
