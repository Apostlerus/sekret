import { ForgotPin, SetPinForm, UnlockForm } from '@/features/unlock'
import type { VaultInfo } from '@/shared/api'
import { Card, Heading, Logo, Text } from '@/shared/ui'
import { SettingsButton } from '@/widgets/settings'
import s from './LockPage.module.css'

// Замок: ввести пин-код (mode unlock) или задать его сундуку, созданному до пин-кода (mode set)
export function LockPage({
  mode,
  wait,
  onOpen,
  onReset
}: {
  mode: 'unlock' | 'set'
  wait?: number
  onOpen: (info: VaultInfo) => void
  onReset: () => void
}) {
  return (
    <div className={s.root} data-role={mode === 'set' ? 'set-pin-page' : 'lock-page'}>
      <Card className={s.card}>
        <div className={s.head}>
          <Logo size={56} />
          <div>
            <Heading level={1}>Секретница</Heading>
            <Text tone="muted">{mode === 'set' ? 'Задайте пин-код для этого устройства' : 'Заблокировано'}</Text>
          </div>
          <span className={s.side}>
            <SettingsButton />
          </span>
        </div>
        {mode === 'set' ? (
          <>
            <Text tone="muted" size="s">
              С версии 0.0.9 сундук на устройстве зашифрован пин-кодом, а окно закрывается после простоя. Задайте пин-код один раз — записи
              останутся на месте.
            </Text>
            <SetPinForm onDone={onOpen} />
          </>
        ) : (
          <>
            <UnlockForm onUnlock={onOpen} initialWait={wait} />
            <div>
              <ForgotPin onReset={onReset} />
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
