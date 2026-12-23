import type { Entry } from '@/shared/api'
import { t } from '@/shared/i18n'

// Подпись сайта: без https:// и www., без косой черты в конце
export const siteLabel = (site: string) =>
  site
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '')

// Адрес для браузера или null, если это не сайт: «Wi-Fi офис», 10.0.0.5, db.example.com:22.
// Порт без https:// — почти всегда SSH или база; сайт на особом порту пишут с https://
export function siteUrl(site: string): string | null {
  const s = site.trim()
  if (!s || /\s/.test(s)) return null
  if (/^https?:\/\//i.test(s)) return s
  const host = s.split(/[/?#]/)[0]
  // Домен с буквенной зоной в конце: example.com, оценка.рф
  if (/^([\p{L}\p{N}-]+\.)+\p{L}{2,}$/u.test(host)) return 'https://' + s
  return null
}

// Как запись видна в списке: по сайту; у старых записей без сайта — по названию, дальше по логину
export const entryName = (e: Pick<Entry, 'site' | 'title' | 'login'>) => siteLabel(e.site) || e.title || e.login || t('без адреса')

// Комментарий; у старых записей его место занимает название, если оно не стало подписью
export const entryNote = (e: Pick<Entry, 'site' | 'title' | 'note'>) => e.note || (e.site ? e.title : '')
