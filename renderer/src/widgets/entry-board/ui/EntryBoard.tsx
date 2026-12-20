import { useState } from 'react'
import { countBy, customTab, EntryRow, isTotp, envCounts, EnvFilter, envKey, envOf, envTone, matches, tabKey, type ScopeFilter } from '@/entities/entry'
import { canInvite, canWrite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { AddEntry } from '@/features/add-entry'
import { CopyLogin, CopyPassword, CopyTotp, FieldList } from '@/features/copy-secret'
import { EditEntry } from '@/features/edit-entry'
import { HistoryButton } from '@/features/entry-history'
import { StarButton } from '@/features/star-entry'
import { SiteLink } from '@/features/open-site'
import { ManageEnvs, ManageEnvsButton, ManageTabsButton } from '@/features/manage-tabs'
import { PurgeButton, RestoreButton, TrashButton } from '@/features/trash-entry'
import type { Entry, EntryVersion, Env } from '@/shared/api'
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

const EnvTag = ({ env }: { env: Env | null }) => env && <Tag tone={envTone(env)}>{env.name}</Tag>

// Записи сундука: вкладки «Все · Общее · Личное · Корзина», форма новой записи, список
export function EntryBoard({ query }: { query: string }) {
  const { entries, loaded, info, tabs: own, envs } = useVault()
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
  // Среда сужает любую вкладку и остаётся выбранной, когда вкладку меняют. Среду убрали — фильтр снимается
  const [pickedEnv, setPickedEnv] = useState<string | null>(null)
  const env = envs.some((v) => envKey(v) === pickedEnv) ? pickedEnv : null
  const inEnv = (e: Entry) => {
    const own = envOf(e, envs)
    return !env || (!!own && envKey(own) === env)
  }
  const [envsOpen, setEnvsOpen] = useState(false)
  const inTab = entries.filter((e) => matches(e, tab, ''))
  const shown = entries
    .filter((e) => matches(e, tab, query) && inEnv(e))
    .sort((a, b) => (tab === 'change' ? Number(a.change === 'done') - Number(b.change === 'done') : 0))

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
      <EnvFilter items={envCounts(inTab, envs, env)} value={env} onChange={setPickedEnv} />
      {tab === 'change' ? (
        <Text size="s" data-role="change-summary">
          Пароли, которые {info?.changeAfter?.length ? `видел(а) ${info.changeAfter.join(', ')}` : 'видел отозванный'}: стереть их у него нельзя — их надо
          сменить. Если в записи есть код 2FA, перевыпустите на сайте и его: ключ отозванный тоже видел. Запись отмечается сама, когда в ней меняют пароль.
          Сменено {count.changed} из {count.change}.
        </Text>
      ) : tab === 'trash' ? (
        <Text tone="muted" size="s">
          Удалённые записи. Вернуть может любой в команде, кроме «только просмотр». Навсегда: личные — вы сами, общие — админ.
        </Text>
      ) : (
        <Card>
          <AddEntry tab={tab} sharedAllowed={writeShared} env={env} envExtra={<ManageEnvsButton onClick={() => setEnvsOpen(true)} />} />
        </Card>
      )}
      {envsOpen && <ManageEnvs onClose={() => setEnvsOpen(false)} />}
      <Card className={s.list} data-role="list">
        {shown.map((e) => (
          <EntryRow
            key={e.scope + e.id}
            entry={e}
            site={<SiteLink entry={e} />}
            env={<EnvTag env={envOf(e, envs)} />}
            login={<CopyLogin login={e.login} />}
            password={
              <>
                <CopyPassword password={e.password} />
                {e.fields.filter(isTotp).map((f, i) => (
                  <CopyTotp key={i} link={f.value} label={f.name || undefined} />
                ))}
              </>
            }
            version={<HistoryButton entry={e} mayWrite={mayWrite(e.scope) && !e.trashed} show={showVersion} />}
            fields={
              (tab === 'change' || e.fields.some((f) => !isTotp(f)) || (e.tabs || []).some((id) => tabName.has(e.scope + ':' + id))) && (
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
                  <FieldList fields={e.fields.filter((f) => !isTotp(f))} />
                </>
              )
            }
            actions={
              !mayWrite(e.scope) ? (
                !e.trashed && <StarButton entry={e} />
              ) : e.trashed ? (
                <>
                  <RestoreButton entry={e} />
                  {mayPurge(e.scope) && <PurgeButton entry={e} />}
                </>
              ) : (
                <>
                  <StarButton entry={e} />
                  <EditEntry entry={e} />
                  <TrashButton entry={e} />
                </>
              )
            }
          />
        ))}
        {loaded && shown.length === 0 && (
          <Text tone="muted" className={s.empty}>
            {query || env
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
