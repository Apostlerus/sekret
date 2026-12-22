import { useEffect, useRef, type ReactNode } from 'react'
import type { Entry } from '@/shared/api'
import { ChevronIcon, IconButton, LetterBadge, StarIcon, Text } from '@/shared/ui'
import { entryName, entryNote } from '../model/site'
import { when } from '../model/version'
import s from './EntryRow.module.css'

// Строка записи: то, ради чего открывают Секретницу, — сайт, логин, пароль. Остальное — в карточке: щелчок по строке.
// Готовые элементы (site, login, password) передают срезы выше
export function EntryRow({
  entry,
  site,
  marks,
  where,
  login,
  password,
  actions,
  onOpen,
  selected = false
}: {
  entry: Entry
  site: ReactNode
  // Рядом с сайтом: среда, «две правки сразу», «сменить пароль»
  marks?: ReactNode
  // Из какого сундука, если их несколько
  where?: ReactNode
  login: ReactNode
  password: ReactNode
  // Вместо стрелки: кнопки корзины
  actions?: ReactNode
  onOpen?: () => void
  // Выбрана стрелками: Enter скопирует её пароль
  selected?: boolean
}) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected) row.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  const personal = entry.scope === 'personal'
  const note = entry.trashed ? `удалено ${when(entry.trashed.at)}` : entryNote(entry)
  return (
    <div
      ref={row}
      className={[s.root, selected && s.selected, onOpen && s.opens].filter(Boolean).join(' ')}
      data-entry={entry.id}
      data-selected={selected || undefined}
      onClick={(e) => {
        // Кнопки в строке делают своё; события из диалогов сюда тоже всплывают
        const on = e.target as HTMLElement
        if (row.current?.contains(on) && !on.closest('button, a')) onOpen?.()
      }}
    >
      <LetterBadge text={entryName(entry)} personal={personal} />
      <div className={s.title}>
        <div className={s.name}>
          {site}
          {entry.star && (
            <span className={s.star} title="В избранном">
              <StarIcon filled />
            </span>
          )}
          {marks}
        </div>
        {(note || where) && (
          <Text tone="muted" size="s" truncate title={note} data-role="note">
            {where} {note}
          </Text>
        )}
      </div>
      <div className={s.cell}>{login}</div>
      <div className={s.cell}>{password}</div>
      <div className={s.actions}>
        {actions ?? (
          <IconButton label="Открыть запись" size="s" onClick={onOpen} data-role="entry-open">
            <ChevronIcon />
          </IconButton>
        )}
      </div>
    </div>
  )
}
