import { useEffect, useRef, useState, type RefObject } from 'react'
import type { ScopeFilter } from '@/entities/entry'
import { useVault, VaultProvider, VaultStatus } from '@/entities/vault'
import { JoinRequests } from '@/features/admit-member'
import { HandoverBanners } from '@/features/handover'
import { PersonalBanner } from '@/features/own-devices'
import { RevokedBanner } from '@/features/rejoin-vault'
import { api, type VaultInfo } from '@/shared/api'
import { decimal, t } from '@/shared/i18n'
import { Text, useToast } from '@/shared/ui'
import { EntryBoard } from '@/widgets/entry-board'
import { VaultHeader } from '@/widgets/vault-header'
import { useFitWindow } from '../model/useFitWindow'
import { usePageKeys } from '../model/usePageKeys'
import s from './VaultPage.module.css'

// Открытый сундук: шапка, записи, внизу состояние и версия
export function VaultPage({ info, version, onLock }: { info: VaultInfo; version?: string; onLock: () => void }) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<ScopeFilter>('all')
  const [adding, setAdding] = useState(false)
  const main = useRef<HTMLElement>(null)
  usePageKeys(onLock, () => setAdding(true))
  // Заперли — «Вернуть» в сообщении внизу уже ни к чему, и имени записи на замке не место
  const toast = useToast()
  useEffect(() => () => toast(null), [toast])
  return (
    <VaultProvider initial={info}>
      <div className={s.root}>
        <VaultHeader query={query} onQuery={setQuery} onAdd={() => setAdding(true)} onTrash={() => setTab('trash')} onLock={onLock} />
        <main className={s.main} ref={main}>
          <RevokedBanner />
          <PersonalBanner />
          <HandoverBanners />
          <JoinRequests />
          <EntryBoard query={query} tab={tab} onTab={setTab} adding={adding} onAdding={setAdding} />
        </main>
        <Footer version={version} main={main} />
      </div>
    </VaultProvider>
  )
}

// Время от запуска окна до первого списка замеряем, когда записи прочитаны; оно в подсказке у версии
function Footer({ version, main }: { version?: string; main: RefObject<HTMLElement | null> }) {
  const { loaded } = useVault()
  const foot = useRef<HTMLElement>(null)
  useFitWindow(loaded, main, foot)
  const [uptime, setUptime] = useState<number | null>(null)
  useEffect(() => {
    if (loaded && uptime === null) api.uptimeMs().then(setUptime, () => {})
  }, [loaded, uptime])
  return (
    <footer className={s.foot} ref={foot}>
      <Text tone="muted">
        <VaultStatus />
      </Text>
      <Text
        size="s"
        tone="muted"
        title={uptime !== null ? t('от запуска до списка: {decimal} с', { decimal: decimal(uptime / 1000, 2) }) : undefined}
        data-role="version"
      >
        {version ? t('версия ') + version : ''}
      </Text>
    </footer>
  )
}
