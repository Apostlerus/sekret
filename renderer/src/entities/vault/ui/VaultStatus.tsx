import { roleLabel } from '@/entities/member'
import { t } from '@/shared/i18n'
import { Text } from '@/shared/ui'
import { useVault } from '../model/vault'

// Строка состояния: кто вы в сундуке и сколько устройств на связи. Длина журнала — в подсказке
export function VaultStatus() {
  const { info, vaults, current, stopped } = useVault()
  if (stopped)
    return (
      <Text tone="danger" size="s">
        {t('ядро остановилось')}
      </Text>
    )
  if (!info) return null
  const vault = vaults.find((v) => v.scope === current) ?? (vaults.length === 1 ? vaults[0] : null)
  if (!vault && vaults.length > 1)
    return (
      <Text size="s" data-role="status">
        {t('на связи: {n}', { n: vaults.reduce((n, v) => n + v.peers, 0) })}
      </Text>
    )
  const now = vault ?? info
  return (
    <Text size="s" title={t('Записей в журнале: {count}', { count: now.length })} data-role="status">
      {t('{text} · на связи: {peers}', { text: now.role ? t('вы: ') + roleLabel(now.role) : t('ждёт приёма'), peers: now.peers })}
    </Text>
  )
}
