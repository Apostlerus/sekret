import { useEffect, useState } from 'react'
import { roleLabel } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type JoinRequest } from '@/shared/api'
import { quoted, t } from '@/shared/i18n'
import { Banner, Button, useToast } from '@/shared/ui'
import s from './JoinRequests.module.css'

// «Мария, ноутбук просит войти — пустить?» Чужих видят админ и помощник, своё новое устройство — каждый (решает ядро)
export function JoinRequests() {
  const { refresh, vaults } = useVault()
  const where = (r: JoinRequest) => (vaults.length > 1 ? quoted(vaults.find((v) => v.scope === r.scope)?.label ?? t('Общее')) : t('сундук'))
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
      toast(admit ? (r.own ? t('Подключаем: ') : t('Пустили: ')) + (r.name || t('новое устройство')) : t('Отказали'))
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
              ? t('{name} просит подключиться как ваш компьютер', { name: r.name || t('Новое устройство') })
              : t('{name} просит войти в {vault} как «{role}»', { name: r.name || t('Новое устройство'), vault: where(r), role: roleLabel(r.role) })
          }
          action={
            <span className={s.actions}>
              <Button variant="ghost" onClick={() => decide(r, false)} data-role="refuse">
                {t('Отказать')}
              </Button>
              <Button variant="primary" onClick={() => decide(r, true)} data-role="admit">
                {r.own ? t('Подключить') : t('Пустить')}
              </Button>
            </span>
          }
        >
          {r.own
            ? t('Он увидит все ваши личные записи. Подключайте, только если сами ввели там код.')
            : t('Пускайте, только если ждёте этого человека: имя он написал сам. Устройство {key}.', { key: r.key.slice(0, 8) })}
        </Banner>
      ))}
    </div>
  )
}
