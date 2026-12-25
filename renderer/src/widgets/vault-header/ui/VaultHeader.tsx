import { isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { InviteButton } from '@/features/invite-member'
import { LockButton } from '@/features/lock-vault'
import { MembersButton } from '@/features/manage-members'
import { ManageLabelsButton } from '@/features/manage-labels'
import { ManageVaultsButton } from '@/features/manage-vaults'
import { t } from '@/shared/i18n'
import { modKey } from '@/shared/lib'
import { Bar, Button, Garland, Input, Menu, PlusIcon, SearchIcon, TrashIcon } from '@/shared/ui'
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
    <Bar className={s.bar}>
      <Input
        className={s.search}
        icon={<SearchIcon />}
        placeholder={t('Поиск ({modKey}+F)', { modKey })}
        title={t('Слова в любом порядке: сайт, логин, комментарий, сундук, метка. Стрелки выбирают запись, Enter копирует пароль')}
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
        {t('Добавить')}
      </Button>
      <LockButton onLock={onLock} />
      <Menu label={t('Меню')}>
        <InviteButton />
        <MembersButton />
        <ManageVaultsButton />
        <ManageLabelsButton />
        <Button icon={<TrashIcon />} onClick={onTrash} data-role="trash-show">
          {t('Корзина')}
        </Button>
        <SettingsButton labeled unlocked admin={vaults.some((v) => isAdmin(v.role))} />
      </Menu>
      <Garland width={3840} span={120} className={s.garland} />
    </Bar>
  )
}
