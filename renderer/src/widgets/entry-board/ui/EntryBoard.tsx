import { useState } from 'react'
import { countBy, customTab, EntryRow, matches, tabKey, type ScopeFilter } from '@/entities/entry'
import { canInvite, canWrite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { AddEntry } from '@/features/add-entry'
import { CopyLogin, CopyPassword, FieldList } from '@/features/copy-secret'
import { EditEntry } from '@/features/edit-entry'
import { HistoryButton } from '@/features/entry-history'
import { SiteLink } from '@/features/open-site'
import { ManageTabsButton } from '@/features/manage-tabs'
import { PurgeButton, RestoreButton, TrashButton } from '@/features/trash-entry'
import type { EntryVersion } from '@/shared/api'
import { Card, Tabs, Tag, Text } from '@/shared/ui'
import s from './EntryBoard.module.css'

// Версия в истории целиком: пароль под точками, копируется щелчком, как в списке
const showVersion = (v: EntryVersion) => (
  <>
    <Text size="s">{v.site || v.title}</Text>
    <span className={s.pair}>
      <CopyLogin login={v.login} />
      <CopyPassword password={v.password} />
    </span>
    {v.note && <Text size="s">{v.note}</Text>}
    {v.fields.length > 0 && <FieldList fields={v.fields} />}
  </>
)

// Записи сундука: вкладки «Все · Общее · Личное · Корзина», форма новой записи, список
export function EntryBoard({ query }: { query: string }) {
  const { entries, loaded, info, tabs: own } = useVault()
  // «Только просмотр» меняет лишь свои личные записи; общие — смотреть и копировать
  const writeShared = canWrite(info?.role)
  const mayWrite = (scope: 'shared' | 'personal') => scope === 'personal' || writeShared
  const mayPurge = (scope: 'shared' | 'personal') => scope === 'personal' || isAdmin(info?.role)
  const [picked, setPicked] = useState<ScopeFilter>('all')
  // Вкладку убрали (у нас или у другого) — возвращаемся на «Все»
  const gone = customTab(picked) && !own.some((t) => tabKey(t.scope, t.id) === picked)
  const tab: ScopeFilter = gone ? 'all' : picked
  const setTab = setPicked
  const tabName = new Map(own.map((t) => [t.scope + ':' + t.id, t.name]))
  const live = entries.filter((e) => !e.trashed)
  const count = countBy(entries)
  // «Что сменить» видят админ и помощник, пока в списке есть записи
  const showChange = canInvite(info?.role) && count.change > 0
  const shown = entries.filter((e) => matches(e, tab, query)).sort((a, b) => (tab === 'change' ? Number(a.change === 'done') - Number(b.change === 'done') : 0))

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
          ...own.map((t) => ({
            value: tabKey(t.scope, t.id),
            label: t.scope === 'personal' ? t.name + ' · личн.' : t.name,
            count: live.filter((e) => e.scope === t.scope && (e.tabs || []).includes(t.id)).length
          })),
          { value: 'trash', label: 'Корзина', count: count.trash },
          ...(showChange ? [{ value: 'change' as const, label: 'Что сменить', count: count.change - count.changed }] : [])
        ]}
        extra={<ManageTabsButton />}
      />
      {tab === 'change' ? (
        <Text size="s" data-role="change-summary">
          Пароли, которые {info?.changeAfter?.length ? `видел(а) ${info.changeAfter.join(', ')}` : 'видел отозванный'}: стереть их у него нельзя — их надо
          сменить. Запись отмечается сама, когда в ней меняют пароль. Сменено {count.changed} из {count.change}.
        </Text>
      ) : tab === 'trash' ? (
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
            version={<HistoryButton entry={e} mayWrite={mayWrite(e.scope) && !e.trashed} show={showVersion} />}
            fields={
              (tab === 'change' || e.fields.length > 0 || (e.tabs || []).some((id) => tabName.has(e.scope + ':' + id))) && (
                <>
                  {tab === 'change' && (
                    <Text size="s" tone={e.change === 'done' ? 'muted' : 'danger'} data-change={e.change}>
                      {e.change === 'done' ? 'пароль сменён' : 'пароль надо сменить'}
                    </Text>
                  )}
                  {(e.tabs || []).some((id) => tabName.has(e.scope + ':' + id)) && (
                    <span className={s.tags} data-role="entry-tabs">
                      {(e.tabs || [])
                        .filter((id) => tabName.has(e.scope + ':' + id))
                        .map((id) => (
                          <Tag key={id}>{tabName.get(e.scope + ':' + id)}</Tag>
                        ))}
                    </span>
                  )}
                  {e.fields.length > 0 && <FieldList fields={e.fields} />}
                </>
              )
            }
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
