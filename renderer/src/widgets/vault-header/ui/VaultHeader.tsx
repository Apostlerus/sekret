import { VaultStatus } from '@/entities/vault'
import { InviteButton } from '@/features/invite-member'
import { LockButton } from '@/features/lock-vault'
import { MembersButton } from '@/features/manage-members'
import { modKey } from '@/shared/lib'
import { Bar, Heading, Input, Logo, SearchIcon } from '@/shared/ui'
import { SettingsButton } from '@/widgets/settings'
import s from './VaultHeader.module.css'

// Шапка сундука: значок, поиск, «Участники», «Пригласить», настройки, замок, строка состояния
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
        placeholder={`Поиск (${modKey}+F)`}
        title="Слова в любом порядке: сайт, логин, комментарий, сундук, вкладка, среда. Стрелки выбирают запись, Enter копирует пароль"
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || !query) return
          e.preventDefault()
          onQuery('')
        }}
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        name="search"
        autoComplete="off"
      />
      <MembersButton />
      <InviteButton />
      <SettingsButton labeled unlocked />
      <LockButton onLock={onLock} />
      <div className={s.status}>
        <VaultStatus />
      </div>
    </Bar>
  )
}
