import { useState, type ReactNode } from 'react'
import { canInvite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { InviteDialog } from '@/features/invite-member'
import { MembersDialog } from '@/features/manage-members'
import { RenameVaultDialog } from '@/features/manage-vaults'
import type { Scope } from '@/shared/api'
import { t } from '@/shared/i18n'
import { ContextMenu, InviteIcon, MenuItem, PencilIcon, UsersIcon, type MenuPoint } from '@/shared/ui'

type Ask = 'invite' | 'members' | 'rename'

// Меню на вкладке сундука: пригласить, участники, переименовать — сразу об этом сундуке. Остальное — в «⋯».
// Сундук ищем заново: пока меню или окно открыто, его могли переименовать, убрать или сменить вам роль
export function useVaultMenu(): { open: (scope: Scope, at: MenuPoint) => void; marked: Scope | null; view: ReactNode } {
  const { vaults } = useVault()
  const [menu, setMenu] = useState<{ scope: Scope; at: MenuPoint } | null>(null)
  const [ask, setAsk] = useState<{ scope: Scope; what: Ask } | null>(null)
  const vault = menu && vaults.find((v) => v.scope === menu.scope)
  const about = ask && vaults.find((v) => v.scope === ask.scope)
  const stop = () => setAsk(null)
  const item = (what: Ask) => ({ onClick: () => menu && setAsk({ scope: menu.scope, what }), 'data-role': 'menu-' + what })

  const view = (
    <>
      {menu && vault && (
        <ContextMenu key={`${menu.scope} ${menu.at.x} ${menu.at.y}`} at={menu.at} label={vault.label} onClose={() => setMenu(null)}>
          {canInvite(vault.role) && (
            <MenuItem icon={<InviteIcon />} {...item('invite')}>
              {t('Пригласить')}
            </MenuItem>
          )}
          <MenuItem icon={<UsersIcon />} {...item('members')}>
            {t('Участники')}
          </MenuItem>
          {isAdmin(vault.role) && (
            <MenuItem icon={<PencilIcon />} {...item('rename')}>
              {t('Переименовать')}
            </MenuItem>
          )}
        </ContextMenu>
      )}
      {about && ask.what === 'invite' && <InviteDialog scope={about.scope} onClose={stop} />}
      {about && ask.what === 'members' && <MembersDialog only={about.scope} onClose={stop} />}
      {about && ask.what === 'rename' && <RenameVaultDialog vault={about} onClose={stop} />}
    </>
  )
  return { open: (scope, at) => setMenu({ scope, at }), marked: vault?.scope ?? null, view }
}
