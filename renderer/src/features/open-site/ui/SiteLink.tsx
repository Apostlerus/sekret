import { entryName, siteUrl } from '@/entities/entry'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Text, TextLink, useToast } from '@/shared/ui'

// Сайт записи. Если это адрес сайта — ссылка, щелчок открывает его в браузере; иначе просто подпись (host:22, Wi-Fi)
export function SiteLink({ entry }: { entry: Entry }) {
  const toast = useToast()
  const name = entryName(entry)
  const url = siteUrl(entry.site)
  if (!url) return <Text truncate>{name}</Text>
  return (
    <TextLink title={t('Открыть ') + url} data-role="site" onClick={() => api.openSite(url).catch((e) => toast(String(e)))}>
      {name}
    </TextLink>
  )
}
