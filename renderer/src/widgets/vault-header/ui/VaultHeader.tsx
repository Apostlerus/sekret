import { VaultStatus } from '@/entities/vault'
import { InviteButton } from '@/features/invite-member'
import { LockButton } from '@/features/lock-vault'
import { Bar, Heading, Input, Logo, SearchIcon } from '@/shared/ui'
import { SettingsButton } from '@/widgets/settings'
import s from './VaultHeader.module.css'

// Шапка сундука: значок, поиск, «Пригласить», настройки, замок, строка состояния
export function VaultHeader({ query, onQuery, onLock }: { query: string; onQuery: (query: string) => void; onLock: () => void }) {
  return (
    <Bar>
      <div className={s.brand}>
        <Logo size={28} />
        <Heading level={2} className={s.title}>
          Секретница
        </Heading>
      </div>
      <Input
        className={s.search}
        icon={<SearchIcon />}
        placeholder="Поиск по сайту, логину, комментарию"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        name="search"
        autoComplete="off"
      />
      <InviteButton />
      <SettingsButton labeled />
      <LockButton onLock={onLock} />
      <div className={s.status}>
        <VaultStatus />
      </div>
    </Bar>
  )
}
