import { OpenVault } from '@/features/open-vault'
import { SkinPicker } from '@/features/switch-skin'
import type { VaultInfo } from '@/shared/api'
import { Card, Heading, Logo, Text } from '@/shared/ui'
import s from './SetupPage.module.css'

// Первый запуск: сундука на устройстве ещё нет
export function SetupPage({ onOpen }: { onOpen: (info: VaultInfo) => void }) {
  return (
    <div className={s.root}>
      <Card className={s.card}>
        <div className={s.head}>
          <Logo size={56} />
          <div>
            <Heading level={1}>Секретница</Heading>
            <Text tone="muted">Пароли команды без сервера</Text>
          </div>
          <span className={s.skin}>
            <SkinPicker />
          </span>
        </div>
        <OpenVault onOpen={onOpen} />
      </Card>
    </div>
  )
}
