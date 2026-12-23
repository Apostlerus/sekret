import { useState } from 'react'
import { OpenVault, type Way } from '@/features/open-vault'
import type { VaultInfo } from '@/shared/api'
import { SettingsButton } from '@/widgets/settings'
import { StartWindow } from '@/widgets/start-window'

const NOTE: Record<Way, string> = { invite: 'Вход по приглашению', create: 'Новый сундук', recover: 'Восстановление по листу' }

// Первый запуск: сундука на устройстве ещё нет. first — ответ уже известен: вернулись с ожидания, чтобы ввести другой код
export function SetupPage({ first = null, version, onOpen }: { first?: Way | null; version?: string; onOpen: (info: VaultInfo) => void }) {
  const [way, setWay] = useState<Way | null>(first)
  return (
    <StartWindow note={way ? NOTE[way] : 'Пароли команды без сервера'} side={<SettingsButton />} version={version}>
      <OpenVault way={way} onWay={setWay} onOpen={onOpen} />
    </StartWindow>
  )
}
