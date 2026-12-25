import { ForgotPin, SetPinForm, UnlockForm } from '@/features/unlock'
import type { VaultInfo } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Text, useFestive } from '@/shared/ui'
import { SettingsButton } from '@/widgets/settings'
import { StartWindow } from '@/widgets/start-window'

interface LockPageProps {
  mode: 'unlock' | 'set'
  wait?: number
  version?: string
  onOpen: (info: VaultInfo) => void
  onReset: () => void
}

// Замок: ввести пин-код (mode unlock) или задать его сундуку, созданному до пин-кода (mode set)
export function LockPage({ mode, wait, version, onOpen, onReset }: LockPageProps) {
  const festive = useFestive()
  const locked = festive === 'before' ? t('С наступающим!') : festive === 'after' ? t('С Новым годом!') : t('Заблокировано')
  return (
    <StartWindow
      role={mode === 'set' ? 'set-pin-page' : 'lock-page'}
      note={mode === 'set' ? t('Задайте пин-код для этого устройства') : locked}
      snow={mode === 'unlock'}
      side={<SettingsButton />}
      version={version}
      foot={mode === 'unlock' && <ForgotPin onReset={onReset} />}
    >
      {mode === 'set' ? (
        <>
          <Text tone="muted" size="s">
            {t(
              'С версии 0.0.9 сундук на устройстве зашифрован пин-кодом, а окно закрывается после простоя. Задайте пин-код один раз — записи останутся на месте.'
            )}
          </Text>
          <SetPinForm onDone={onOpen} />
        </>
      ) : (
        <UnlockForm onUnlock={onOpen} initialWait={wait} />
      )}
    </StartWindow>
  )
}
