import { isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { InviteButton } from '@/features/invite-member'
import { LockButton } from '@/features/lock-vault'
import { MembersButton } from '@/features/manage-members'
import { ManageEnvsButton, ManageTabsButton } from '@/features/manage-tabs'
import { ManageVaults } from '@/features/manage-vaults'
import { modKey } from '@/shared/lib'
import { Bar, Button, Input, Menu, PlusIcon, SearchIcon, TrashIcon } from '@/shared/ui'
import { SettingsButton } from '@/widgets/settings'
import s from './VaultHeader.module.css'

// Шапка сундука: поиск, «Добавить», замок и меню. В меню — то, за чем заходят редко
export function VaultHeader({
  query,
  onQuery,
  onAdd,
  onTrash,
  onLock
}: {
  query: string
  onQuery: (query: string) => void
  onAdd: () => void
  onTrash: () => void
  onLock: () => void
}) {
  const { vaults } = useVault()
  return (
    <Bar>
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
      <Button variant="primary" icon={<PlusIcon />} onClick={onAdd} title={`${modKey}+N`} data-role="add-show">
        Добавить
      </Button>
      <LockButton onLock={onLock} />
      <Menu label="Меню">
        <InviteButton />
        <MembersButton />
        <ManageTabsButton top={<ManageVaults />} />
        <ManageEnvsButton />
        <Button icon={<TrashIcon />} onClick={onTrash} data-role="trash-show">
          Корзина
        </Button>
        <SettingsButton labeled unlocked admin={vaults.some((v) => isAdmin(v.role))} />
      </Menu>
    </Bar>
  )
}
