import type { Label } from '@/shared/api'
import { t } from '@/shared/i18n'
import { cx, Text } from '@/shared/ui'
import s from './LabelChips.module.css'

// Метки в форме записи: щелчок ставит метку и снимает её, можно несколько
export function LabelChips({ labels, value, onChange }: { labels: Label[]; value: string[]; onChange: (ids: string[]) => void }) {
  if (labels.length === 0) return null
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
  return (
    <div className={s.root} data-role="label-chips">
      <Text tone="muted" size="s">
        {t('Метки:')}
      </Text>
      {labels.map((l) => (
        <button
          key={l.id}
          type="button"
          className={cx(s.chip, value.includes(l.id) && s.on)}
          aria-pressed={value.includes(l.id)}
          data-chip={l.id}
          onClick={() => toggle(l.id)}
        >
          {l.name}
        </button>
      ))}
    </div>
  )
}
