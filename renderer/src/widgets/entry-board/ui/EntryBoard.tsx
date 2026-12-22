import { useEffect, useState } from 'react'
import {
  countBy,
  customTab,
  isVaultTab,
  EntryRow,
  isTotp,
  envCounts,
  EnvFilter,
  envKey,
  envOf,
  envTone,
  inTab,
  searchEntries,
  tabKey,
  type ScopeFilter
} from '@/entities/entry'
import { canWrite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { AddEntry } from '@/features/add-entry'
import { CopyLogin, CopyPassword, CopyTotp, FieldList } from '@/features/copy-secret'
import { EditEntry } from '@/features/edit-entry'
import { ClashMark, HistoryButton } from '@/features/entry-history'
import { StarButton } from '@/features/star-entry'
import { SiteLink } from '@/features/open-site'
import { ManageEnvs, ManageEnvsButton, ManageTabsButton } from '@/features/manage-tabs'
import { ManageVaults } from '@/features/manage-vaults'
import { MoveButton } from '@/features/move-entry'
import { PurgeButton, RestoreButton, TrashButton } from '@/features/trash-entry'
import type { Entry, EntryVersion, Env, Scope } from '@/shared/api'
import { plural } from '@/shared/lib'
import { Button, Card, LockIcon, Tabs, Tag, Text } from '@/shared/ui'
import { useRowKeys } from '../model/useRowKeys'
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

// Записи: вкладки «Все · сундуки · Личное · свои вкладки · Корзина», форма новой записи, список
export function EntryBoard({ query }: { query: string }) {
  const { entries: every, loaded, info, tabs: own, envs, vaults, roleIn, setCurrent } = useVault()
  // Где «только просмотр» — смотреть и копировать; свои личные записи меняет каждый
  const mayWrite = (scope: Scope) => canWrite(roleIn(scope))
  const mayPurge = (scope: Scope) => isAdmin(roleIn(scope))
  // «Что сменить» видит тот, кто может сменить; в личных — сам человек
  const entries = every.map((e) => (e.change && !canWrite(roleIn(e.scope)) ? { ...e, change: null } : e))
  const [picked, setPicked] = useState<ScopeFilter>('all')
  // Вкладку убрали (у нас или у другого) — возвращаемся на «Все»
  const gone = customTab(picked)
    ? !own.some((t) => tabKey(t.scope, t.id) === picked)
    : isVaultTab(picked) && picked !== 'personal' && !vaults.some((v) => v.scope === picked)
  const tab: ScopeFilter = gone ? 'all' : picked
  const setTab = setPicked
  // Шапка и окна «Участники», «Пригласить» — о сундуке открытой вкладки
  const here = customTab(tab)?.scope ?? (isVaultTab(tab) ? tab : null)
  useEffect(() => setCurrent(here === 'personal' ? null : here), [here, setCurrent])
  const vaultLabel = (scope: Scope) => vaults.find((v) => v.scope === scope)?.label ?? ''
  const several = vaults.length > 1
  const tabName = new Map(own.map((t) => [t.scope + ':' + t.id, t.name]))
  const live = entries.filter((e) => !e.trashed)
  const count = countBy(entries)
  const showChange = count.change > 0
  // Среда сужает любую вкладку и остаётся выбранной, когда вкладку меняют. Среду убрали — фильтр снимается
  const [pickedEnv, setPickedEnv] = useState<string | null>(null)
  const env = envs.some((v) => envKey(v) === pickedEnv) ? pickedEnv : null
  const inEnv = (e: Entry) => {
    const own = envOf(e, envs)
    return !env || (!!own && envKey(own) === env)
  }
  const [envsOpen, setEnvsOpen] = useState(false)
  const tabEntries = entries.filter((e) => inTab(e, tab))
  const labels = (e: Entry) =>
    [
      e.scope === 'personal' ? 'личное' : vaultLabel(e.scope),
      envOf(e, envs)?.name ?? '',
      ...(e.tabs || []).map((id) => tabName.get(e.scope + ':' + id) ?? '')
    ].join(' ')
  const shown = searchEntries(tabEntries.filter(inEnv), query, labels).sort((a, b) =>
    tab === 'change' ? Number(a.change === 'done') - Number(b.change === 'done') : 0
  )
  // Нашлось и за пределами открытой вкладки или среды
  const elsewhere = query.trim() && tab !== 'trash' ? searchEntries(live, query, labels).filter((e) => !shown.includes(e)).length : 0
  const selected = useRowKeys(shown, query)

  return (
    <div className={s.root}>
      <Tabs
        label="Какие записи показать"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'all', label: 'Все', count: count.all },
          ...vaults.map((v) => ({
            value: v.scope,
            label: v.label,
            count: count.in(v.scope),
            ...(v.role === 'viewer' ? { icon: <LockIcon />, title: 'У вас здесь только просмотр' } : {})
          })),
          { value: 'personal', label: 'Личное', count: count.in('personal') },
          ...own.map((t) => ({
            value: tabKey(t.scope, t.id),
            label: t.scope === 'personal' ? t.name + ' · личн.' : several ? `${t.name} · ${vaultLabel(t.scope)}` : t.name,
            count: live.filter((e) => e.scope === t.scope && (e.tabs || []).includes(t.id)).length
          })),
          { value: 'trash', label: 'Корзина', count: count.trash },
          ...(showChange ? [{ value: 'change' as const, label: 'Что сменить', count: count.change - count.changed }] : [])
        ]}
        extra={<ManageTabsButton top={<ManageVaults />} />}
      />
      <EnvFilter items={envCounts(tabEntries, envs, env)} value={env} onChange={setPickedEnv} />
      {tab === 'change' ? (
        <Text size="s" data-role="change-summary">
          Эти пароли знают те, у кого доступа больше нет{info?.changeAfter?.length ? `: ${info.changeAfter.join(', ')}` : ''}. Сюда же попадают записи,
          перенесённые из другого сундука. Стереть пароль у человека нельзя — его надо сменить, а если в записи есть код 2FA, перевыпустить на сайте и его.
          Запись отмечается сама, когда в ней меняют пароль. Сменено {count.changed} из {count.change}.
        </Text>
      ) : tab === 'trash' ? (
        <Text tone="muted" size="s">
          Удалённые записи. Вернуть может любой участник сундука, кроме «только просмотр». Навсегда: личные — вы сами, остальные — админ сундука.
        </Text>
      ) : (
        <Card>
          <AddEntry tab={tab} env={env} envExtra={<ManageEnvsButton onClick={() => setEnvsOpen(true)} />} />
        </Card>
      )}
      {envsOpen && <ManageEnvs onClose={() => setEnvsOpen(false)} />}
      <Card className={s.list} data-role="list">
        {shown.map((e) => (
          <EntryRow
            key={e.scope + e.id}
            entry={e}
            selected={selected === e.scope + e.id}
            clash={!e.trashed && <ClashMark entry={e} mayWrite={mayWrite(e.scope)} show={showVersion} />}
            site={<SiteLink entry={e} />}
            env={<EnvTag env={envOf(e, envs)} />}
            where={several && here !== e.scope && <Tag>{vaultLabel(e.scope)}</Tag>}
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
                  <MoveButton entry={e} />
                  <TrashButton entry={e} />
                </>
              )
            }
          />
        ))}
        {loaded && shown.length === 0 && (
          <Text tone="muted" className={s.empty}>
            {query.trim() || env
              ? 'Ничего не нашлось'
              : tab === 'trash'
                ? 'Корзина пуста'
                : tab === 'personal'
                  ? 'Личных записей пока нет. Их видите только вы, на своих компьютерах'
                  : 'Записей пока нет'}
          </Text>
        )}
      </Card>
      {elsewhere > 0 && (
        <Button
          variant="ghost"
          onClick={() => {
            setTab('all')
            setPickedEnv(null)
          }}
          data-role="search-elsewhere"
        >
          {shown.length > 0 ? 'Ещё' : 'Есть'} {plural(elsewhere, 'запись', 'записи', 'записей')} вне этой вкладки: показать все
        </Button>
      )}
    </div>
  )
}
