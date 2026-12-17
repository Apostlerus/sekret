import { useEffect, useState } from 'react'
import { canInvite, ROLE_LABEL } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type JoinRequest } from '@/shared/api'
import { Banner, Button, useToast } from '@/shared/ui'
import s from './JoinRequests.module.css'

// «Мария, ноутбук просит войти — пустить?» Видят админ и помощник
export function JoinRequests() {
  const { info, refresh } = useVault()
  const toast = useToast()
  const [requests, setRequests] = useState<JoinRequest[]>([])
  const allowed = canInvite(info?.role)

  useEffect(() => {
    if (!allowed) return
    let off: (() => void) | undefined
    let alive = true
    api.requests().then(
      (r) => alive && setRequests(r),
      () => {}
    )
    api
      .onCore((e) => {
        if (e.event === 'requests') setRequests(e.data)
      })
      .then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    return () => {
      alive = false
      off?.()
    }
  }, [allowed])

  if (!allowed || requests.length === 0) return null

  const decide = async (r: JoinRequest, admit: boolean) => {
    try {
      await (admit ? api.admit(r.key) : api.refuse(r.key))
      setRequests((list) => list.filter((x) => x.key !== r.key))
      toast(admit ? 'Пустили: ' + (r.name || 'новое устройство') : 'Отказали')
      await refresh()
    } catch (e) {
      toast(String(e))
    }
  }

  return (
    <div className={s.root} data-role="requests">
      {requests.map((r) => (
        <Banner
          key={r.key}
          title={`${r.name || 'Новое устройство'} просит войти в сундук как «${ROLE_LABEL[r.role]}»`}
          action={
            <span className={s.actions}>
              <Button variant="ghost" onClick={() => decide(r, false)} data-role="refuse">
                Отказать
              </Button>
              <Button variant="primary" onClick={() => decide(r, true)} data-role="admit">
                Пустить
              </Button>
            </span>
          }
        >
          Пускайте, только если ждёте этого человека: имя он написал сам. Устройство {r.key.slice(0, 8)}.
        </Banner>
      ))}
    </div>
  )
}
