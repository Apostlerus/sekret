import { useEffect, useState } from 'react'
import { api, type UpdateStatus } from '@/shared/api'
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
      title={open ? 'Свернуть' : 'Что нового'}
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
  const notes = u.notes ? <Notes text={u.notes} /> : null
  const start = () => api.updateNow().catch((e) => toast(String(e)))

  switch (u.state) {
    case 'available':
      return (
        <Banner
          title={`Есть новая версия ${u.version} (у вас ${u.current})`}
          action={
            <Button variant="primary" icon={<DownloadIcon />} onClick={start} data-role="update">
              Обновить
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
              ? `Скачиваю версию ${u.version}: ${mb(u.done ?? 0)} из ${mb(u.total)} МБ, ${Math.floor(((u.done ?? 0) / u.total) * 100)} %`
              : `Скачиваю версию ${u.version}: ${mb(u.done ?? 0)} МБ`
          }
        >
          {notes}
          <Progress value={u.done ?? 0} max={u.total} />
        </Banner>
      )
    case 'installing':
      return <Banner title={`Ставлю версию ${u.version}. Программа закроется и откроется снова`} />
    case 'error':
      return (
        <Banner tone="danger" title={`Версия ${u.version} не скачалась: ${u.error}`} action={<Button onClick={start}>Повторить</Button>}>
          {notes}
        </Banner>
      )
    default:
      return null
  }
}
