import { Text } from '@/shared/ui'
import { useVault } from '../model/vault'

// Строка состояния: сколько устройств на связи, принято ли это устройство, длина журнала
export function VaultStatus() {
  const { info, stopped } = useVault()
  if (stopped) return <Text tone="danger" size="s">ядро остановилось</Text>
  if (!info) return null
  return (
    <Text size="s" data-role="status">
      в сети: {info.peers} · {info.accepted === false ? 'ждёт приёма' : 'принято'} · записей в журнале: {info.length}
    </Text>
  )
}
