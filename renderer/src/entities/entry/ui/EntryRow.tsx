import { useEffect, useRef, type ReactNode } from 'react'
import type { Entry } from '@/shared/api'
import { LetterBadge, Tag, Text } from '@/shared/ui'
import { entryName, entryNote } from '../model/site'
import { when } from '../model/version'
import s from './EntryRow.module.css'

// Строка записи: буква, сайт и комментарий, логин, пароль, под ними свои поля. Что делать с ними, решают срезы
// выше: они передают готовые элементы в site, login, password, version, fields и actions
export function EntryRow({
  entry,
  site,
  env,
  where,
  login,
  password,
  version,
  fields,
  actions,
  clash,
  selected = false
}: {
  entry: Entry
  site: ReactNode
  // Метка среды: «Прод»
  env?: ReactNode
  // Из какого сундука, если их несколько
  where?: ReactNode
  login: ReactNode
  password: ReactNode
  version: ReactNode
  fields?: ReactNode
  actions?: ReactNode
  // Пометка «две правки сразу»
  clash?: ReactNode
  // Выбрана стрелками: Enter скопирует её пароль
  selected?: boolean
}) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected) row.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  const personal = entry.scope === 'personal'
  const note = entryNote(entry)
  return (
    <div ref={row} className={selected ? `${s.root} ${s.selected}` : s.root} data-entry={entry.id} data-selected={selected || undefined}>
      <LetterBadge text={entryName(entry)} personal={personal} />
      <div className={s.title}>
        <div className={s.name}>
          {site} {env} {clash}
        </div>
        {note && (
          <Text size="s" truncate title={note} data-role="note">
            {note}
          </Text>
        )}
        <Text tone="muted" size="s" truncate>
          {personal ? <Tag tone="personal">личное</Tag> : where} {entry.trashed ? `удалено ${when(entry.trashed.at)} · ${entry.trashed.by}` : version}
        </Text>
      </div>
      <div className={s.cell}>{login}</div>
      <div className={s.cell}>{password}</div>
      <div className={s.actions}>{actions}</div>
      {fields && <div className={s.fields}>{fields}</div>}
    </div>
  )
}
