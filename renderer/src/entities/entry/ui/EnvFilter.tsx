import type { Env } from '@/shared/api'
import { cx } from '@/shared/ui'
import s from './TabChips.module.css'

// Второй ряд под вкладками: «Все · Прод · Стейдж · Тест». Сужает список открытой вкладки
export function EnvFilter({
  items,
  value,
  onChange
}: {
  items: { env: Env; key: string; count: number }[]
  value: string | null
  onChange: (key: string | null) => void
}) {
  if (items.length === 0) return null
  const chip = (key: string | null, label: string, count?: number) => (
    <button
      key={key ?? ''}
      type="button"
      className={cx(s.chip, value === key && s.on)}
      aria-pressed={value === key}
      data-env={key ?? 'all'}
      onClick={() => onChange(key)}
    >
      {label}
      {count !== undefined ? ' ' + count : ''}
    </button>
  )
  return (
    <div className={s.root} role="group" aria-label="Среда" data-role="env-filter">
      {chip(null, 'Все среды')}
      {items.map((i) => chip(i.key, i.env.name, i.count))}
    </div>
  )
}
