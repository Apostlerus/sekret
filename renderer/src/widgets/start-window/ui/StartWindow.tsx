import { useRef, type ReactNode } from 'react'
import { t } from '@/shared/i18n'
import { Card, Garland, Heading, Logo, Snow, Text } from '@/shared/ui'
import { useCompactWindow } from '../model/useCompactWindow'
import s from './StartWindow.module.css'

interface StartWindowProps {
  note: ReactNode
  side?: ReactNode
  role?: string
  snow?: boolean
  version?: string
  // Слева в нижней строке, справа в ней версия
  foot?: ReactNode
  children: ReactNode
}

// Экран до сундука: первый запуск, пин-код, ожидание приёма. Само окно ужимается до этой формы
export function StartWindow({ note, side, role, snow, version, foot, children }: StartWindowProps) {
  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  useCompactWindow(root, card)
  return (
    <div className={s.root} data-role={role} ref={root}>
      <Card className={s.card} ref={card}>
        {snow && <Snow />}
        <Garland width={960} live />
        <div className={s.head}>
          <Logo size={56} />
          <div>
            <Heading level={1}>{t('Секретница')}</Heading>
            <Text tone="muted">{note}</Text>
          </div>
          {side && <span className={s.side}>{side}</span>}
        </div>
        {children}
        <div className={s.foot}>
          {foot}
          {/* Место занято и до ответа программы: иначе окно подпрыгнет, когда версия придёт */}
          <Text size="s" tone="muted" className={s.version} data-role="version">
            {version ? t('версия ') + version : '\u00a0'}
          </Text>
        </div>
      </Card>
    </div>
  )
}
