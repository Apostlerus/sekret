import { useEffect, useRef, type ReactNode } from 'react'
import type { Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { ChevronIcon, IconButton, StarIcon, Text } from '@/shared/ui'
import { entryNote } from '../model/site'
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
  onMenu,
  selected = false
}: {
  entry: Entry
  site: ReactNode
  // Рядом с сайтом: метки, «две правки сразу», «сменить пароль»
  marks?: ReactNode
  // «Личное» или имя сундука, если их несколько
  where?: string | false
  login: ReactNode
  password: ReactNode
  // Вместо стрелки: кнопки корзины
  actions?: ReactNode
  onOpen?: () => void
  // Правая кнопка: где открыть меню
  onMenu?: (at: { x: number; y: number }) => void
  // Выбрана стрелками: Enter скопирует её пароль
  selected?: boolean
}) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (selected) row.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  const note = entry.trashed ? t('удалено {when}', { when: when(entry.trashed.at) }) : entryNote(entry)
  const under = [where, note].filter(Boolean).join(' · ')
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
      onMouseDown={(e) => {
        // Правая кнопка не уводит курсор из поиска: закрыли меню — можно печатать дальше
        if (e.button === 2 && onMenu && row.current?.contains(e.target as HTMLElement)) e.preventDefault()
      }}
      onContextMenu={(e) => {
        if (!onMenu || !row.current?.contains(e.target as HTMLElement)) return
        e.preventDefault()
        onMenu({ x: e.clientX, y: e.clientY })
      }}
    >
      <div className={s.title}>
        <div className={s.name}>
          {site}
          {entry.star && (
            <span className={s.star} title={t('В избранном')}>
              <StarIcon filled />
            </span>
          )}
          {marks}
        </div>
        {under && (
          <Text tone="muted" size="s" truncate title={under} data-role="note">
            {under}
          </Text>
        )}
      </div>
      <div className={s.cell}>{login}</div>
      <div className={s.cell}>{password}</div>
      <div className={s.actions}>
        {actions ?? (
          <span className={s.open}>
            <IconButton label={t('Открыть запись')} size="s" onClick={onOpen} data-role="entry-open">
              <ChevronIcon />
            </IconButton>
          </span>
        )}
      </div>
    </div>
  )
}
