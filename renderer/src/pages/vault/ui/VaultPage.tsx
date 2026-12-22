import { useEffect, useState } from 'react'
import type { ScopeFilter } from '@/entities/entry'
import { useVault, VaultProvider, VaultStatus } from '@/entities/vault'
import { JoinRequests } from '@/features/admit-member'
import { HandoverBanners } from '@/features/handover'
import { PersonalBanner } from '@/features/own-devices'
import { RevokedBanner } from '@/features/rejoin-vault'
import { api, type VaultInfo } from '@/shared/api'
import { Text } from '@/shared/ui'
import { EntryBoard } from '@/widgets/entry-board'
import { VaultHeader } from '@/widgets/vault-header'
import { useFitWindow } from '../model/useFitWindow'
import { usePageKeys } from '../model/usePageKeys'
import s from './VaultPage.module.css'

// Открытый сундук: шапка, записи, внизу время запуска и версия
export function VaultPage({ info, version, onLock }: { info: VaultInfo; version?: string; onLock: () => void }) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<ScopeFilter>('all')
  const [adding, setAdding] = useState(false)
  usePageKeys(onLock, () => setAdding(true))
  return (
    <VaultProvider initial={info}>
      <div className={s.root}>
        <VaultHeader query={query} onQuery={setQuery} onAdd={() => setAdding(true)} onTrash={() => setTab('trash')} onLock={onLock} />
        <main className={s.main}>
          <RevokedBanner />
          <PersonalBanner />
          <HandoverBanners />
          <JoinRequests />
          <EntryBoard query={query} tab={tab} onTab={setTab} adding={adding} onAdding={setAdding} />
        </main>
        <Footer version={version} />
      </div>
    </VaultProvider>
  )
}

// Время от запуска окна до первого списка: замеряем, когда записи прочитаны
function Footer({ version }: { version?: string }) {
  const { loaded } = useVault()
  useFitWindow(loaded)
  const [uptime, setUptime] = useState<number | null>(null)
  useEffect(() => {
    if (loaded && uptime === null) api.uptimeMs().then(setUptime, () => {})
  }, [loaded, uptime])
  return (
    <footer className={s.foot}>
      <Text tone="muted">
        <VaultStatus />
      </Text>
      <Text size="s" tone="muted" data-role="timing">
        {uptime !== null ? `от запуска до списка: ${(uptime / 1000).toFixed(2).replace('.', ',')} с` : ''}
      </Text>
      <Text size="s" tone="muted" data-role="version">
        {version ? 'версия ' + version : ''}
      </Text>
    </footer>
  )
}
