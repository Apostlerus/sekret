import { useEffect, useState } from 'react'
import { ROLE_LABEL } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type JoinRequest } from '@/shared/api'
import { Banner, Button, useToast } from '@/shared/ui'
import s from './JoinRequests.module.css'

// «Мария, ноутбук просит войти — пустить?» Чужих видят админ и помощник, своё новое устройство — каждый (решает ядро)
export function JoinRequests() {
  const { refresh, vaults } = useVault()
  const where = (r: JoinRequest) => (vaults.length > 1 ? `«${vaults.find((v) => v.scope === r.scope)?.label ?? 'Общее'}»` : 'сундук')
  const toast = useToast()
  const [requests, setRequests] = useState<JoinRequest[]>([])

  useEffect(() => {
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
  }, [])

  if (requests.length === 0) return null

  const decide = async (r: JoinRequest, admit: boolean) => {
    try {
      await (admit ? api.admit(r.key) : api.refuse(r.key))
      setRequests((list) => list.filter((x) => x.key !== r.key))
      toast(admit ? (r.own ? 'Подключаем: ' : 'Пустили: ') + (r.name || 'новое устройство') : 'Отказали')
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
          title={
            r.own
              ? `${r.name || 'Новое устройство'} просит подключиться как ваш компьютер`
              : `${r.name || 'Новое устройство'} просит войти в ${where(r)} как «${ROLE_LABEL[r.role]}»`
          }
          action={
            <span className={s.actions}>
              <Button variant="ghost" onClick={() => decide(r, false)} data-role="refuse">
                Отказать
              </Button>
              <Button variant="primary" onClick={() => decide(r, true)} data-role="admit">
                {r.own ? 'Подключить' : 'Пустить'}
              </Button>
            </span>
          }
        >
          {r.own
            ? 'Он увидит все ваши личные записи. Подключайте, только если сами ввели там код.'
            : `Пускайте, только если ждёте этого человека: имя он написал сам. Устройство ${r.key.slice(0, 8)}.`}
        </Banner>
      ))}
    </div>
  )
}
