import type { EntryVersion } from '@/shared/api'
import { dateTime, t } from '@/shared/i18n'
import { isTotp } from './totp'

export const when = (at?: number) => (at ? dateTime(at) : t('дата неизвестна'))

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
    now.password !== prev.password && t('пароль'),
    now.login !== prev.login && t('логин'),
    where(now) !== where(prev) && t('сайт'),
    now.note !== prev.note && t('комментарий'),
    codes(now) !== codes(prev) && t('код 2FA'),
    fields(now) !== fields(prev) && t('свои поля')
  ].filter((x): x is string => !!x)
}
