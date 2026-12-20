import type { EntryVersion } from '@/shared/api'
import { isTotp } from './totp'

export const when = (at?: number) =>
  at ? new Date(at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'дата неизвестна'

// Чем версия отличается от предыдущей: «пароль», «логин и комментарий». prev нет — запись только создана
export function changes(now: EntryVersion, prev?: EntryVersion) {
  if (!prev) return []
  const fields = (v: EntryVersion) => JSON.stringify(v.fields.filter((f) => !isTotp(f)).map((f) => [f.name, f.value, f.secret]))
  const codes = (v: EntryVersion) =>
    v.fields
      .filter(isTotp)
      .map((f) => f.value)
      .join()
  const where = (v: EntryVersion) => v.site || v.title
  return [
    now.password !== prev.password && 'пароль',
    now.login !== prev.login && 'логин',
    where(now) !== where(prev) && 'сайт',
    now.note !== prev.note && 'комментарий',
    codes(now) !== codes(prev) && 'код 2FA',
    fields(now) !== fields(prev) && 'свои поля'
  ].filter((x): x is string => !!x)
}
