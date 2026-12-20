import { ROLE_LABEL } from '@/entities/member'
import { Text } from '@/shared/ui'
import { useVault } from '../model/vault'

// Строка состояния: сколько устройств на связи, принято ли это устройство, длина журнала
export function VaultStatus() {
  const { info, vaults, current, stopped } = useVault()
  if (stopped)
    return (
      <Text tone="danger" size="s">
        ядро остановилось
      </Text>
    )
  if (!info) return null
  const vault = vaults.find((v) => v.scope === current) ?? (vaults.length === 1 ? vaults[0] : null)
  if (!vault && vaults.length > 1)
    return (
      <Text size="s" data-role="status">
        сундуков: {vaults.length} · на связи: {vaults.reduce((n, v) => n + v.peers, 0)}
      </Text>
    )
  const now = vault ?? info
  return (
    <Text size="s" data-role="status">
      {now.role ? 'вы: ' + ROLE_LABEL[now.role] : 'ждёт приёма'} · в сети: {now.peers} · записей в журнале: {now.length}
    </Text>
  )
}
