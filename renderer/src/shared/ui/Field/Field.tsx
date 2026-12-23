import type { ReactNode } from 'react'
import { Text } from '../Text/Text'
import s from './Field.module.css'

// Строка формы: подпись слева, поле справа. Подпись видна и у заполненного поля
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={s.root}>
      <Text tone="muted" size="s">
        {label}
      </Text>
      {children}
    </label>
  )
}
