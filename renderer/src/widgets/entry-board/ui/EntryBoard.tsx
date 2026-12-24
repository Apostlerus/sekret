import { useEffect, useState } from 'react'
import {
  countBy,
  EntryRow,
  hasLabel,
  inTab,
  isTotp,
  isVaultTab,
  labelKey,
  labelsIn,
  labelsOf,
  fieldName,
  labelTone,
  searchEntries,
  type ScopeFilter
} from '@/entities/entry'
import { canWrite, isAdmin } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { AddEntry } from '@/features/add-entry'
import { CopyLogin, CopyPassword, CopyTotp, FieldList } from '@/features/copy-secret'
import { EditDialog } from '@/features/edit-entry'
import { ClashMark, HistoryButton } from '@/features/entry-history'
import { MoveDialog } from '@/features/move-entry'
import { SiteLink } from '@/features/open-site'
import { PurgeButton, PurgeDialog, RestoreButton, TrashDialog } from '@/features/trash-entry'
import type { Entry, EntryVersion, Label, Scope } from '@/shared/api'
import { plural, t } from '@/shared/i18n'
import { Button, Card, LockIcon, Select, Tabs, Tag, Text, type MenuPoint } from '@/shared/ui'
import { EntryCard } from './EntryCard'
import { EntryMenu, type Ask } from './EntryMenu'
import { useVaultMenu } from './useVaultMenu'
import { keyOf, useRowKeys } from '../model/useRowKeys'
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

// Метки записи. В строке — не больше max, об остальных говорит «+2»: названия — в подсказке и в карточке
function LabelTags({ labels, max = Infinity }: { labels: Label[]; max?: number }) {
  const rest = labels.slice(max)
  return (
    <>
      {labels.slice(0, max).map((l) => (
        <Tag key={l.id} tone={labelTone(l)}>
          {l.name}
        </Tag>
      ))}
      {rest.length > 0 && (
        <Text tone="muted" size="s" title={rest.map((l) => l.name).join(', ')}>
          +{rest.length}
        </Text>
      )}
    </>
  )
}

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
  const { entries: every, loaded, info, labels, vaults, roleIn, setCurrent } = useVault()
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
  const live = entries.filter((e) => !e.trashed)
  const count = countBy(entries)

  // Метки, которые стоят на записях этой вкладки. Нет таких — нет и списка
  const tabEntries = entries.filter((e) => inTab(e, tab))
  const [pickedMark, setPickedMark] = useState('')
  const marks = labelsIn(tabEntries, labels).map((l) => ({ value: labelKey(l), label: l.name }))
  const mark = marks.some((m) => m.value === pickedMark) ? pickedMark : ''
  const marked = (e: Entry) => !mark || hasLabel(e, labels, mark)

  const words = (e: Entry) => [e.scope === 'personal' ? t('личное') : vaultLabel(e.scope), ...labelsOf(e, labels).map((l) => l.name)].join(' ')
  const shown = searchEntries(tabEntries.filter(marked), query, words).sort((a, b) =>
    tab === 'change' ? Number(a.change === 'done') - Number(b.change === 'done') : 0
  )
  // Нашлось и за пределами открытой вкладки или метки
  const elsewhere = query.trim() && tab !== 'trash' ? searchEntries(live, query, words).filter((e) => !shown.includes(e)).length : 0
  // Меню записи и окно, которое из него открыли. Запись ищем заново: её могли изменить или убрать, пока окно открыто
  const [menu, setMenu] = useState<{ key: string; at: MenuPoint } | null>(null)
  const [ask, setAsk] = useState<{ key: string; what: Ask } | null>(null)
  const menuFor = menu && shown.find((e) => keyOf(e) === menu.key)
  const askFor = ask && entries.find((e) => keyOf(e) === ask.key)
  const stopAsking = () => setAsk(null)
  const { selected, select } = useRowKeys(shown, query, {
    remove: (e) => {
      if (e.trashed ? mayPurge(e.scope) : mayWrite(e.scope)) setAsk({ key: keyOf(e), what: e.trashed ? 'purge' : 'trash' })
    },
    menu: (e, at) => setMenu({ key: keyOf(e), at })
  })
  const vaultMenu = useVaultMenu()
  const [openKey, setOpenKey] = useState<string | null>(null)
  const opened = live.find((e) => keyOf(e) === openKey)

  return (
    // data-filtered: список короче полного — окно под него не ужимается (pages/vault/model/useFitWindow.ts)
    <div className={s.root} data-filtered={tab !== 'all' || !!mark || !!query.trim() || undefined}>
      <Tabs
        label={t('Какие записи показать')}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'all', label: t('Все') },
          ...vaults.map((v) => ({
            value: v.scope,
            label: v.label,
            marked: vaultMenu.marked === v.scope,
            onMenu: (at: MenuPoint) => vaultMenu.open(v.scope, at),
            ...(v.role === 'viewer' ? { icon: <LockIcon />, title: t('У вас здесь только просмотр') } : {})
          })),
          { value: 'personal', label: t('Личное') },
          ...(count.change > 0 ? [{ value: 'change', label: t('Что сменить'), count: count.change - count.changed }] : []),
          ...(tab === 'trash' ? [{ value: 'trash', label: t('Корзина'), count: count.trash }] : [])
        ]}
        extra={
          marks.length > 0 && (
            <Select
              className={s.marks}
              name="mark"
              aria-label={t('Метка')}
              value={mark}
              onChange={(e) => setPickedMark(e.target.value)}
              options={[{ value: '', label: t('Все метки') }, ...marks]}
            />
          )
        }
      />
      {tab === 'change' ? (
        <Text size="s" data-role="change-summary">
          {t(
            'Эти пароли знают те, у кого доступа больше нет{text}. Сюда же попадают записи, перенесённые из другого сундука. Стереть пароль у человека нельзя — его надо сменить, а если в записи есть код 2FA, перевыпустить на сайте и его. Запись отмечается сама, когда в ней меняют пароль. Сменено {changed} из {change}.',
            { text: info?.changeAfter?.length ? `: ${info.changeAfter.join(', ')}` : '', changed: count.changed, change: count.change }
          )}
        </Text>
      ) : (
        tab === 'trash' && (
          <Text tone="muted" size="s">
            {t('Удалённые записи. Вернуть может любой участник сундука, кроме «только просмотр». Навсегда: личные — вы сами, остальные — админ сундука.')}
          </Text>
        )
      )}
      {adding && <AddEntry tab={tab} mark={mark} onClose={() => onAdding(false)} />}
      <Card className={s.list} data-role="list">
        {shown.map((e) => (
          <EntryRow
            key={keyOf(e)}
            entry={e}
            selected={selected === keyOf(e)}
            site={<SiteLink entry={e} />}
            marks={
              <>
                <LabelTags labels={labelsOf(e, labels)} max={2} />
                {!e.trashed && <ClashMark entry={e} mayWrite={mayWrite(e.scope)} show={showVersion} />}
                {tab === 'change' && (
                  <Text size="s" tone={e.change === 'done' ? 'muted' : 'danger'} data-change={e.change}>
                    {e.change === 'done' ? t('пароль сменён') : t('пароль надо сменить')}
                  </Text>
                )}
              </>
            }
            where={!here && (e.scope === 'personal' ? t('Личное') : several && vaultLabel(e.scope))}
            login={e.login && <CopyLogin login={e.login} />}
            password={
              <>
                <CopyPassword password={e.password} />
                {e.fields.filter(isTotp).map((f, i) => (
                  <CopyTotp key={i} link={f.value} label={fieldName(f) || undefined} />
                ))}
              </>
            }
            onOpen={e.trashed ? undefined : () => setOpenKey(keyOf(e))}
            onMenu={(at) => {
              select(e)
              setMenu({ key: keyOf(e), at })
            }}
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
                ? t('Ничего не нашлось')
                : tab === 'trash'
                  ? t('Корзина пуста')
                  : tab === 'personal'
                    ? t('Личных записей пока нет. Их видите только вы, на своих компьютерах')
                    : t('Записей пока нет. Сохраните первый пароль кнопкой «Добавить»')}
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
          {t('{text} {count} вне этой вкладки: показать все', {
            text: shown.length > 0 ? t('Ещё') : t('Есть'),
            count: plural(elsewhere, 'запись', 'записи', 'записей')
          })}
        </Button>
      )}
      {opened && (
        <EntryCard
          entry={opened}
          mayWrite={mayWrite(opened.scope)}
          tags={
            <>
              {opened.scope === 'personal' ? <Tag>{t('Личное')}</Tag> : <Tag>{vaultLabel(opened.scope)}</Tag>}
              <LabelTags labels={labelsOf(opened, labels)} />
            </>
          }
          history={<HistoryButton entry={opened} mayWrite={mayWrite(opened.scope)} show={showVersion} />}
          onClose={() => setOpenKey(null)}
        />
      )}
      {menu && menuFor && (
        <EntryMenu
          key={`${menu.key} ${menu.at.x} ${menu.at.y}`}
          entry={menuFor}
          at={menu.at}
          mayWrite={mayWrite(menuFor.scope)}
          mayPurge={mayPurge(menuFor.scope)}
          onAsk={(what) => setAsk({ key: menu.key, what })}
          onClose={() => setMenu(null)}
        />
      )}
      {vaultMenu.view}
      {askFor && ask.what === 'edit' && <EditDialog entry={askFor} onClose={stopAsking} />}
      {askFor && ask.what === 'copy' && <AddEntry tab={tab} like={askFor} onClose={stopAsking} />}
      {askFor && ask.what === 'move' && <MoveDialog entry={askFor} onClose={stopAsking} />}
      {askFor && ask.what === 'trash' && <TrashDialog entry={askFor} onClose={stopAsking} />}
      {askFor && ask.what === 'purge' && <PurgeDialog entry={askFor} onClose={stopAsking} />}
    </div>
  )
}
