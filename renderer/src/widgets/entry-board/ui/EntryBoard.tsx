import { useEffect, useState } from 'react'
import { countBy, EntryRow, envCounts, envKey, envOf, envTone, inTab, isTotp, isVaultTab, searchEntries, tabKey, type ScopeFilter } from '@/entities/entry'
import { canWrite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { AddEntry } from '@/features/add-entry'
import { CopyLogin, CopyPassword, CopyTotp, FieldList } from '@/features/copy-secret'
import { ClashMark, HistoryButton } from '@/features/entry-history'
import { SiteLink } from '@/features/open-site'
import { PurgeButton, RestoreButton } from '@/features/trash-entry'
import type { Entry, EntryVersion, Env, Scope } from '@/shared/api'
import { plural } from '@/shared/lib'
import { Button, Card, LockIcon, Select, Tabs, Tag, Text } from '@/shared/ui'
import { EntryCard } from './EntryCard'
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

// Записи: вкладки «Все · сундуки · Личное», фильтр по меткам, список. Корзина открывается из меню
export function EntryBoard({
  query,
  tab: picked,
  onTab: setTab,
  adding,
  onAdding
}: {
  query: string
  tab: ScopeFilter
  onTab: (tab: ScopeFilter) => void
  adding: boolean
  onAdding: (on: boolean) => void
}) {
  const { entries: every, loaded, info, tabs: own, envs, vaults, roleIn, setCurrent } = useVault()
  // Где «только просмотр» — смотреть и копировать; свои личные записи меняет каждый
  const mayWrite = (scope: Scope) => canWrite(roleIn(scope))
  const mayPurge = (scope: Scope) => isAdmin(roleIn(scope))
  // «Что сменить» видит тот, кто может сменить; в личных — сам человек
  const entries = every.map((e) => (e.change && !canWrite(roleIn(e.scope)) ? { ...e, change: null } : e))
  // Сундук убрали или отозвали — возвращаемся на «Все»
  const gone = isVaultTab(picked) && picked !== 'personal' && !vaults.some((v) => v.scope === picked)
  const tab: ScopeFilter = gone ? 'all' : picked
  // Окна «Участники», «Пригласить» — о сундуке открытой вкладки
  const here = isVaultTab(tab) ? tab : null
  useEffect(() => setCurrent(here === 'personal' ? null : here), [here, setCurrent])
  const vaultLabel = (scope: Scope) => vaults.find((v) => v.scope === scope)?.label ?? ''
  const several = vaults.length > 1
  const tabName = new Map(own.map((t) => [t.scope + ':' + t.id, t.name]))
  const live = entries.filter((e) => !e.trashed)
  const count = countBy(entries)

  // Метки: свои вкладки и среды одним списком. Показываем только те, что стоят на записях этой вкладки
  const tabEntries = entries.filter((e) => inTab(e, tab))
  const [pickedMark, setPickedMark] = useState('')
  const marks = [
    ...envCounts(tabEntries, envs, null).map((i) => ({ value: 'env:' + i.key, label: i.env.name })),
    ...own
      .filter((t) => tabEntries.some((e) => e.scope === t.scope && (e.tabs || []).includes(t.id)))
      .map((t) => ({
        value: tabKey(t.scope, t.id),
        label: several && !here ? `${t.name} · ${t.scope === 'personal' ? 'личное' : vaultLabel(t.scope)}` : t.name
      }))
  ]
  const mark = marks.some((m) => m.value === pickedMark) ? pickedMark : ''
  const env = mark.startsWith('env:') ? mark.slice(4) : null
  const marked = (e: Entry) => {
    if (!mark) return true
    const its = envOf(e, envs)
    return env ? !!its && envKey(its) === env : inTab(e, mark)
  }

  const labels = (e: Entry) =>
    [
      e.scope === 'personal' ? 'личное' : vaultLabel(e.scope),
      envOf(e, envs)?.name ?? '',
      ...(e.tabs || []).map((id) => tabName.get(e.scope + ':' + id) ?? '')
    ].join(' ')
  const shown = searchEntries(tabEntries.filter(marked), query, labels).sort((a, b) =>
    tab === 'change' ? Number(a.change === 'done') - Number(b.change === 'done') : 0
  )
  // Нашлось и за пределами открытой вкладки или метки
  const elsewhere = query.trim() && tab !== 'trash' ? searchEntries(live, query, labels).filter((e) => !shown.includes(e)).length : 0
  const selected = useRowKeys(shown, query)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const opened = live.find((e) => e.scope + e.id === openKey)

  return (
    // data-filtered: список короче полного — окно под него не ужимается (pages/vault/model/useFitWindow.ts)
    <div className={s.root} data-filtered={tab !== 'all' || !!mark || !!query.trim() || undefined}>
      <Tabs
        label="Какие записи показать"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'all', label: 'Все' },
          ...vaults.map((v) => ({
            value: v.scope,
            label: v.label,
            ...(v.role === 'viewer' ? { icon: <LockIcon />, title: 'У вас здесь только просмотр' } : {})
          })),
          { value: 'personal', label: 'Личное' },
          ...(count.change > 0 ? [{ value: 'change', label: 'Что сменить', count: count.change - count.changed }] : []),
          ...(tab === 'trash' ? [{ value: 'trash', label: 'Корзина', count: count.trash }] : [])
        ]}
        extra={
          marks.length > 0 && (
            <Select
              className={s.marks}
              name="mark"
              aria-label="Метка"
              value={mark}
              onChange={(e) => setPickedMark(e.target.value)}
              options={[{ value: '', label: 'Все метки' }, ...marks]}
            />
          )
        }
      />
      {tab === 'change' ? (
        <Text size="s" data-role="change-summary">
          Эти пароли знают те, у кого доступа больше нет{info?.changeAfter?.length ? `: ${info.changeAfter.join(', ')}` : ''}. Сюда же попадают записи,
          перенесённые из другого сундука. Стереть пароль у человека нельзя — его надо сменить, а если в записи есть код 2FA, перевыпустить на сайте и его.
          Запись отмечается сама, когда в ней меняют пароль. Сменено {count.changed} из {count.change}.
        </Text>
      ) : (
        tab === 'trash' && (
          <Text tone="muted" size="s">
            Удалённые записи. Вернуть может любой участник сундука, кроме «только просмотр». Навсегда: личные — вы сами, остальные — админ сундука.
          </Text>
        )
      )}
      {adding && <AddEntry tab={env || !mark ? tab : mark} env={env} onClose={() => onAdding(false)} />}
      <Card className={s.list} data-role="list">
        {shown.map((e) => (
          <EntryRow
            key={e.scope + e.id}
            entry={e}
            selected={selected === e.scope + e.id}
            site={<SiteLink entry={e} />}
            marks={
              <>
                <EnvTag env={envOf(e, envs)} />
                {!e.trashed && <ClashMark entry={e} mayWrite={mayWrite(e.scope)} show={showVersion} />}
                {tab === 'change' && (
                  <Text size="s" tone={e.change === 'done' ? 'muted' : 'danger'} data-change={e.change}>
                    {e.change === 'done' ? 'пароль сменён' : 'пароль надо сменить'}
                  </Text>
                )}
              </>
            }
            where={!here && (e.scope === 'personal' ? 'Личное' : several && vaultLabel(e.scope))}
            login={e.login && <CopyLogin login={e.login} />}
            password={
              <>
                <CopyPassword password={e.password} />
                {e.fields.filter(isTotp).map((f, i) => (
                  <CopyTotp key={i} link={f.value} label={f.name || undefined} />
                ))}
              </>
            }
            onOpen={e.trashed ? undefined : () => setOpenKey(e.scope + e.id)}
            actions={
              e.trashed ? (
                <>
                  {mayWrite(e.scope) && <RestoreButton entry={e} />}
                  {mayPurge(e.scope) && <PurgeButton entry={e} />}
                </>
              ) : undefined
            }
          />
        ))}
        {loaded && shown.length === 0 && (
          <div className={s.empty}>
            <Text tone="muted">
              {query.trim() || mark
                ? 'Ничего не нашлось'
                : tab === 'trash'
                  ? 'Корзина пуста'
                  : tab === 'personal'
                    ? 'Личных записей пока нет. Их видите только вы, на своих компьютерах'
                    : 'Записей пока нет. Сохраните первый пароль кнопкой «Добавить»'}
            </Text>
          </div>
        )}
      </Card>
      {elsewhere > 0 && (
        <Button
          variant="ghost"
          onClick={() => {
            setTab('all')
            setPickedMark('')
          }}
          data-role="search-elsewhere"
        >
          {shown.length > 0 ? 'Ещё' : 'Есть'} {plural(elsewhere, 'запись', 'записи', 'записей')} вне этой вкладки: показать все
        </Button>
      )}
      {opened && (
        <EntryCard
          entry={opened}
          mayWrite={mayWrite(opened.scope)}
          tags={
            <>
              {opened.scope === 'personal' ? <Tag>Личное</Tag> : <Tag>{vaultLabel(opened.scope)}</Tag>}
              <EnvTag env={envOf(opened, envs)} />
              {(opened.tabs || [])
                .filter((id) => tabName.has(opened.scope + ':' + id))
                .map((id) => (
                  <Tag key={id}>{tabName.get(opened.scope + ':' + id)}</Tag>
                ))}
            </>
          }
          history={<HistoryButton entry={opened} mayWrite={mayWrite(opened.scope)} show={showVersion} />}
          onClose={() => setOpenKey(null)}
        />
      )}
    </div>
  )
}
