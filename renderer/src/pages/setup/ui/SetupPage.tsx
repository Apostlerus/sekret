import { OpenVault } from '@/features/open-vault'
import type { VaultInfo } from '@/shared/api'
import { SettingsButton } from '@/widgets/settings'
import { StartWindow } from '@/widgets/start-window'

// Первый запуск: сундука на устройстве ещё нет
export function SetupPage({ onOpen }: { onOpen: (info: VaultInfo) => void }) {
  return (
    <StartWindow note="Пароли команды без сервера" side={<SettingsButton />}>
      <OpenVault onOpen={onOpen} />
    </StartWindow>
  )
}
