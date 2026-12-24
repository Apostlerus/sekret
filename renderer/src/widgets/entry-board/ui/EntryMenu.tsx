import { entryName, isTotp, siteUrl } from '@/entities/entry'
import { usePlaces } from '@/features/move-entry'
import { starLabel, useStar } from '@/features/star-entry'
import { useRestore } from '@/features/trash-entry'
import type { Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { modKey } from '@/shared/lib'
import {
  ContextMenu,
  CopyIcon,
  KeyIcon,
  LinkIcon,
  LockIcon,
  MenuItem,
  MenuLine,
  MoveIcon,
  PencilIcon,
  RestoreIcon,
  StarIcon,
  TrashIcon,
  UserIcon,
  type MenuPoint
} from '@/shared/ui'
import { useEntryActions } from '../model/useEntryActions'

// Окна, которые открываются из меню
export type Ask = 'edit' | 'copy' | 'move' | 'trash' | 'purge'

// Меню записи по правой кнопке: частое — сверху, с клавишами, удаление — внизу и отдельно. Чего у записи нет, того нет и в меню
export function EntryMenu({
  entry,
  at,
  mayWrite,
  mayPurge,
  onAsk,
  onClose
}: {
  entry: Entry
  at: MenuPoint
  mayWrite: boolean
  mayPurge: boolean
  onAsk: (ask: Ask) => void
  onClose: () => void
}) {
  const actions = useEntryActions()
  const star = useStar()
  const restore = useRestore()
  const places = usePlaces(entry)
  return (
    <ContextMenu at={at} label={entryName(entry)} onClose={onClose}>
      {entry.password && (
        <MenuItem icon={<KeyIcon />} hint="Enter" onClick={() => actions.password(entry)} data-role="menu-password">
          {t('Скопировать пароль')}
        </MenuItem>
      )}
      {entry.login && (
        <MenuItem icon={<UserIcon />} hint="Shift+Enter" onClick={() => actions.login(entry)} data-role="menu-login">
          {t('Скопировать логин')}
        </MenuItem>
      )}
      {entry.fields.some(isTotp) && (
        <MenuItem icon={<LockIcon />} hint="Alt+Enter" onClick={() => actions.code(entry)} data-role="menu-code">
          {t('Скопировать код 2FA')}
        </MenuItem>
      )}
      {siteUrl(entry.site) && (
        <MenuItem icon={<LinkIcon />} hint={`${modKey}+Enter`} onClick={() => actions.site(entry)} data-role="menu-site">
          {t('Открыть сайт')}
        </MenuItem>
      )}
      {entry.trashed ? (
        <>
          {mayWrite && (
            <>
              <MenuLine />
              <MenuItem icon={<RestoreIcon />} onClick={() => restore(entry)} data-role="menu-restore">
                {t('Вернуть')}
              </MenuItem>
            </>
          )}
          {mayPurge && (
            <>
              <MenuLine />
              <MenuItem risky icon={<TrashIcon />} hint="Delete" onClick={() => onAsk('purge')} data-role="menu-purge">
                {t('Удалить навсегда…')}
              </MenuItem>
            </>
          )}
        </>
      ) : (
        <>
          <MenuLine />
          {mayWrite && (
            <>
              <MenuItem icon={<PencilIcon />} onClick={() => onAsk('edit')} data-role="menu-edit">
                {t('Изменить')}
              </MenuItem>
              <MenuItem icon={<CopyIcon />} onClick={() => onAsk('copy')} data-role="menu-copy">
                {t('Сделать копию')}
              </MenuItem>
              {places.length > 0 && (
                <MenuItem icon={<MoveIcon />} onClick={() => onAsk('move')} data-role="menu-move">
                  {t('Перенести')}
                </MenuItem>
              )}
            </>
          )}
          <MenuItem icon={<StarIcon filled={entry.star} />} onClick={() => star(entry)} data-role="menu-star">
            {starLabel(entry)}
          </MenuItem>
          {mayWrite && (
            <>
              <MenuLine />
              <MenuItem risky icon={<TrashIcon />} hint="Delete" onClick={() => onAsk('trash')} data-role="menu-trash">
                {t('Удалить…')}
              </MenuItem>
            </>
          )}
        </>
      )}
    </ContextMenu>
  )
}
