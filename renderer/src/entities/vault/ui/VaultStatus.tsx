import { ROLE_LABEL } from '@/entities/member'
import { Text } from '@/shared/ui'
import { useVault } from '../model/vault'

// Строка состояния: сколько устройств на связи, принято ли это устройство, длина журнала
export function VaultStatus() {
  const { info, stopped } = useVault()
  if (stopped)
    return (
      <Text tone="danger" size="s">
        ядро остановилось
      </Text>
    )
  if (!info) return null
  return (
    <Text size="s" data-role="status">
      {info.role ? 'вы: ' + ROLE_LABEL[info.role] : 'ждёт приёма'} · в сети: {info.peers} · записей в журнале: {info.length}
    </Text>
  )
}
