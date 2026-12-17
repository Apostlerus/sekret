import type { VaultTab } from '@/shared/api'
import { cx, Text } from '@/shared/ui'
import s from './TabChips.module.css'

// В каких своих вкладках лежит запись: щелчок кладёт в вкладку и убирает из неё (как метки, можно в несколько)
export function TabChips({ tabs, value, onChange }: { tabs: VaultTab[]; value: string[]; onChange: (ids: string[]) => void }) {
  if (tabs.length === 0) return null
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <div className={s.root} data-role="tab-chips">
      <Text tone="muted" size="s">
        Вкладки:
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
    </div>
  )
}
