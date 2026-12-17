import { useState } from 'react'
import { countBy, EntryRow, matches, type ScopeFilter } from '@/entities/entry'
import { canWrite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { AddEntry } from '@/features/add-entry'
import { CopyLogin, CopyPassword, FieldList } from '@/features/copy-secret'
import { EditEntry } from '@/features/edit-entry'
import { SiteLink } from '@/features/open-site'
import { PurgeButton, RestoreButton, TrashButton } from '@/features/trash-entry'
import { Card, Tabs, Text } from '@/shared/ui'
import s from './EntryBoard.module.css'

// Записи сундука: вкладки «Все · Общее · Личное · Корзина», форма новой записи, список
export function EntryBoard({ query }: { query: string }) {
  const { entries, loaded, info } = useVault()
  // «Только просмотр» меняет лишь свои личные записи; общие — смотреть и копировать
  const writeShared = canWrite(info?.role)
  const mayWrite = (scope: 'shared' | 'personal') => scope === 'personal' || writeShared
  const mayPurge = (scope: 'shared' | 'personal') => scope === 'personal' || isAdmin(info?.role)
  const [tab, setTab] = useState<ScopeFilter>('all')
  const count = countBy(entries)
  const shown = entries.filter((e) => matches(e, tab, query))

  return (
    <div className={s.root}>
      <Tabs
        label="Какие записи показать"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'all', label: 'Все', count: count.all },
          { value: 'shared', label: 'Общее', count: count.shared },
          { value: 'personal', label: 'Личное', count: count.personal },
          { value: 'trash', label: 'Корзина', count: count.trash }
        ]}
      />
      {tab === 'trash' ? (
        <Text tone="muted" size="s">
          Удалённые записи. Вернуть может любой в команде, кроме «только просмотр». Навсегда: личные — вы сами, общие — админ.
        </Text>
      ) : (
        <Card>
          <AddEntry tab={tab} sharedAllowed={writeShared} />
        </Card>
      )}
      <Card className={s.list} data-role="list">
        {shown.map((e) => (
          <EntryRow
            key={e.scope + e.id}
            entry={e}
            site={<SiteLink entry={e} />}
            login={<CopyLogin login={e.login} />}
            password={<CopyPassword password={e.password} />}
            fields={e.fields.length > 0 && <FieldList fields={e.fields} />}
            actions={
              !mayWrite(e.scope) ? null : e.trashed ? (
                <>
                  <RestoreButton entry={e} />
                  {mayPurge(e.scope) && <PurgeButton entry={e} />}
                </>
              ) : (
                <>
                  <EditEntry entry={e} />
                  <TrashButton entry={e} />
                </>
              )
            }
          />
        ))}
        {loaded && shown.length === 0 && (
          <Text tone="muted" className={s.empty}>
            {query
              ? 'Ничего не нашлось'
              : tab === 'trash'
                ? 'Корзина пуста'
                : tab === 'personal'
                  ? 'Личных записей пока нет. Их видите только вы, на этом устройстве'
                  : 'Записей пока нет'}
          </Text>
        )}
      </Card>
    </div>
  )
}
