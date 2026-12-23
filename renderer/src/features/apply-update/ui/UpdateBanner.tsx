import { useEffect, useState } from 'react'
import { api, type UpdateStatus } from '@/shared/api'
import { currentLang, t, tr } from '@/shared/i18n'
import { mb } from '@/shared/lib'
import { Banner, Button, DownloadIcon, Progress, Text, useToast } from '@/shared/ui'
import s from './UpdateBanner.module.css'

// «Что нового» одной строкой, целиком — по щелчку: на экране входа длинный текст занял бы больше места, чем сам вход
function Notes({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <button
      type="button"
      className={s.notes}
      aria-expanded={open}
      title={open ? t('Свернуть') : t('Что нового')}
      onClick={() => setOpen(!open)}
      data-role="update-notes"
    >
      <Text tone="muted" size="s" truncate={!open}>
        {text}
      </Text>
    </button>
  )
}

// Плашка обновления над всеми экранами (src-tauri/src/update.rs). Без кнопки ничего не скачивается и не ставится
export function UpdateBanner({ onStatus }: { onStatus?: (status: UpdateStatus) => void }) {
  const [u, setU] = useState<UpdateStatus | null>(null)
  const toast = useToast()

  useEffect(() => {
    let off: (() => void) | undefined
    let alive = true
    const take = (next: UpdateStatus) => {
      setU(next)
      onStatus?.(next)
    }
    api.onUpdate(take).then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    api.updateStatus().then(take, () => {})
    return () => {
      alive = false
      off?.()
    }
  }, [onStatus])

  if (!u) return null
  // У старых выпусков английского описания нет: тогда показываем то, что есть
  const text = (currentLang() === 'en' && u.notesEn) || u.notes
  const notes = text ? <Notes text={text} /> : null
  const start = () => api.updateNow().catch((e) => toast(String(e)))

  switch (u.state) {
    case 'available':
      return (
        <Banner
          title={t('Есть новая версия {version} (у вас {current})', { version: u.version, current: u.current })}
          action={
            <Button variant="primary" icon={<DownloadIcon />} onClick={start} data-role="update">
              {t('Обновить')}
            </Button>
          }
        >
          {notes}
        </Banner>
      )
    case 'loading':
      return (
        <Banner
          title={
            u.total
              ? t('Скачиваю версию {version}: {size} из {size2} МБ, {percent} %', {
                  version: u.version,
                  size: mb(u.done ?? 0),
                  size2: mb(u.total),
                  percent: Math.floor(((u.done ?? 0) / u.total) * 100)
                })
              : t('Скачиваю версию {version}: {size} МБ', { version: u.version, size: mb(u.done ?? 0) })
          }
        >
          {notes}
          <Progress value={u.done ?? 0} max={u.total} />
        </Banner>
      )
    case 'installing':
      return <Banner title={t('Ставлю версию {version}. Программа закроется и откроется снова', { version: u.version })} />
    case 'error':
      return (
        <Banner
          tone="danger"
          title={t('Версия {version} не скачалась: {error}', { version: u.version, error: u.error && tr(u.error) })}
          action={<Button onClick={start}>{t('Повторить')}</Button>}
        >
          {notes}
        </Banner>
      )
    default:
      return null
  }
}
