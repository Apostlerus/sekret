import type { ReactNode } from 'react'
import type { Entry } from '@/shared/api'
import { LetterBadge, Tag, Text } from '@/shared/ui'
import { entryName, entryNote } from '../model/site'
import s from './EntryRow.module.css'

const when = (at: number) => (at ? new Date(at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'давно')

// Строка записи: буква, сайт и комментарий, логин, пароль, под ними свои поля. Что делать с ними, решают срезы
// выше: они передают готовые элементы в site, login, password, fields и actions
export function EntryRow({
  entry,
  site,
  login,
  password,
  fields,
  actions
}: {
  entry: Entry
  site: ReactNode
  login: ReactNode
  password: ReactNode
  fields?: ReactNode
  actions?: ReactNode
}) {
  const personal = entry.scope === 'personal'
  const note = entryNote(entry)
  return (
    <div className={s.root} data-entry={entry.id}>
      <LetterBadge text={entryName(entry)} personal={personal} />
      <div className={s.title}>
        <div className={s.name}>{site}</div>
        {note && (
          <Text size="s" truncate title={note} data-role="note">
            {note}
          </Text>
        )}
        <Text tone="muted" size="s" truncate>
          {personal ? <Tag tone="personal">личное</Tag> : null}{' '}
          {entry.trashed ? `удалено ${when(entry.trashed.at)} · ${entry.trashed.by}` : `версия ${entry.version} · ${entry.by}`}
        </Text>
      </div>
      <div className={s.cell}>{login}</div>
      <div className={s.cell}>{password}</div>
      <div className={s.actions}>{actions}</div>
      {fields && <div className={s.fields}>{fields}</div>}
    </div>
  )
}
