import type { ReactNode } from 'react'
import { entryName, entryNote, isTotp } from '@/entities/entry'
import { CopyLogin, CopyPassword, CopyTotp, FieldList } from '@/features/copy-secret'
import { EditEntry } from '@/features/edit-entry'
import { MoveButton } from '@/features/move-entry'
import { SiteLink } from '@/features/open-site'
import { StarButton } from '@/features/star-entry'
import { TrashButton } from '@/features/trash-entry'
import type { Entry } from '@/shared/api'
import { Dialog, Text } from '@/shared/ui'
import s from './EntryCard.module.css'

// Карточка записи: всё, что в ней есть, и всё, что с ней делают
export function EntryCard({
  entry,
  tags,
  history,
  mayWrite,
  onClose
}: {
  entry: Entry
  tags: ReactNode
  history: ReactNode
  mayWrite: boolean
  onClose: () => void
}) {
  const line = (label: string, value: ReactNode) => (
    <div className={s.line}>
      <Text tone="muted" size="s">
        {label}
      </Text>
      <div>{value}</div>
    </div>
  )
  const note = entryNote(entry)
  return (
    <Dialog title={entryName(entry)} onClose={onClose}>
      <div className={s.root} data-role="entry-card">
        {entry.site && line('Сайт', <SiteLink entry={entry} />)}
        {line('Логин', <CopyLogin login={entry.login} />)}
        {line('Пароль', <CopyPassword password={entry.password} />)}
        {entry.fields.filter(isTotp).map((f, i) => (
          <div key={i}>{line(f.name || 'Код 2FA', <CopyTotp link={f.value} label={f.name || undefined} />)}</div>
        ))}
        <FieldList fields={entry.fields.filter((f) => !isTotp(f))} />
        {note && line('Комментарий', <Text>{note}</Text>)}
        {line('Метки', <span className={s.tags}>{tags}</span>)}
        {line('История', <Text size="s">{history}</Text>)}
      </div>
      <div className={s.actions}>
        {mayWrite && <EditEntry entry={entry} />}
        <span className={s.gap} />
        <StarButton entry={entry} />
        {mayWrite && <MoveButton entry={entry} />}
        {mayWrite && <TrashButton entry={entry} />}
      </div>
    </Dialog>
  )
}
