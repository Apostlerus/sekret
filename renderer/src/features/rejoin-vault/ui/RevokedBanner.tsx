import { useState } from 'react'
import { useVault } from '@/entities/vault'
import { api } from '@/shared/api'
import { Banner, Button, Input, Text, useToast } from '@/shared/ui'
import s from './RevokedBanner.module.css'

// Доступ к общему сундуку отозвали (или сундук переехал без ключа для этого устройства): общий сундук стёрт,
// личные записи на месте. Вернуться — по новому приглашению, его снова подтверждает админ или помощник
export function RevokedBanner() {
  const { info, refresh } = useVault()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  // После «Войти» — ждём, пока пустят; пустили — плашка уходит сама
  if (info?.waiting)
    return (
      <div data-role="revoked">
        <Banner title={info.rejected ? 'Вход не удался' : 'Ждём, пока вас пустят'}>
          <Text size="s" tone={info.rejected ? 'danger' : 'default'}>
            {info.rejected || `Попросите пригласившего нажать «Пустить» у «${info.name || 'новое устройство'}».`}
          </Text>
        </Banner>
      </div>
    )
  if (!info?.revoked && !info?.orphan) return null

  const join = async () => {
    setBusy(true)
    try {
      await api.rejoin(code.trim(), name.trim())
      await refresh()
      toast('Заявка отправлена: ждём, пока вас пустят')
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div data-role="revoked">
      <Banner tone="danger" title={info.revoked ? 'Доступ к общему сундуку отозван' : 'Общий сундук переехал без вас'}>
        <Text size="s">
          {info.revoked
            ? 'Общие записи стёрты с этого устройства. Личные записи на месте.'
            : 'Пока устройство было не в сети, сундук переехал в новую базу, а ключа для этого устройства там нет. Личные записи на месте.'}{' '}
          Чтобы вернуться, попросите новое приглашение.
        </Text>
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault()
            void join()
          }}
        >
          <Input name="rejoinCode" placeholder="Код приглашения" value={code} onChange={(e) => setCode(e.target.value)} />
          <Input name="rejoinName" placeholder="Ваше имя: «Мария, ноутбук»" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="rejoin">
            Войти
          </Button>
        </form>
      </Banner>
    </div>
  )
}
