import { useRef, type ReactNode } from 'react'
import { Card, Heading, Logo, Text } from '@/shared/ui'
import { useCompactWindow } from '../model/useCompactWindow'
import s from './StartWindow.module.css'

// Экран до сундука: первый запуск, пин-код, ожидание приёма. Само окно ужимается до этой формы
export function StartWindow({ note, side, role, children }: { note: ReactNode; side?: ReactNode; role?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  useCompactWindow(root, card)
  return (
    <div className={s.root} data-role={role} ref={root}>
      <Card className={s.card} ref={card}>
        <div className={s.head}>
          <Logo size={56} />
          <div>
            <Heading level={1}>Секретница</Heading>
            <Text tone="muted">{note}</Text>
          </div>
          {side && <span className={s.side}>{side}</span>}
        </div>
        {children}
      </Card>
    </div>
  )
}
