import type { ReactNode } from 'react'
import type { Entry } from '@/shared/api'
import { LetterBadge, Tag, Text } from '@/shared/ui'
import s from './EntryRow.module.css'

// Строка записи: буква, название и «куда», логин, пароль. Что делать с логином и паролем, решают срезы выше:
// они передают готовые элементы в login, password и actions
export function EntryRow({ entry, login, password, actions }: { entry: Entry; login: ReactNode; password: ReactNode; actions?: ReactNode }) {
  const personal = entry.scope === 'personal'
  return (
    <div className={s.root} data-entry={entry.id}>
      <LetterBadge text={entry.title} personal={personal} />
      <div className={s.title}>
        <Text truncate className={s.name}>
          {entry.title}
        </Text>
        <Text tone="muted" size="s" truncate>
          {entry.site || 'без адреса'}
          {' · '}
          {personal ? <Tag tone="personal">личное</Tag> : null} версия {entry.version} · {entry.by}
        </Text>
      </div>
      <div className={s.cell}>{login}</div>
      <div className={s.cell}>{password}</div>
      <div className={s.actions}>{actions}</div>
    </div>
  )
}
