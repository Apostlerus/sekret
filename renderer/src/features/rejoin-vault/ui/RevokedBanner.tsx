import { useState } from 'react'
import { InviteField } from '@/entities/invite'
import { isOpen, useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { Banner, Button, Input, Text, useToast } from '@/shared/ui'
import s from './RevokedBanner.module.css'

// Сундуки, которых пока нет на экране: ждём входа, доступ отозвали, сундук переехал без ключа для этого устройства или
// не открылся. Остальные сундуки и личные записи при этом на месте
export function RevokedBanner() {
  const { all } = useVault()
  return all.filter((v) => !isOpen(v)).map((v) => <VaultNotice key={v.scope} vault={v} where={all.length > 1 && v.title ? ` «${v.title}»` : ''} />)
}

function VaultNotice({ vault, where }: { vault: Vault; where: string }) {
  const { refresh } = useVault()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await fn()
      await refresh()
      toast(done)
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }
  // Первый сундук не убирают: без него Секретницы на компьютере нет
  const remove = (label: string) =>
    vault.scope !== 'shared' && (
      <Button variant="ghost" disabled={busy} onClick={() => act(() => api.vaultRemove(vault.scope), 'Сундук убран')} data-role="vault-drop">
        {label}
      </Button>
    )

  if (vault.broken)
    return (
      <div data-role="vault-notice">
        <Banner tone="danger" title={`Сундук${where} не открылся`}>
          <Text size="s">Остальное работает. Перезапустите Секретницу.</Text>
        </Banner>
      </div>
    )
  if (vault.waiting)
    return (
      <div data-role="vault-notice">
        <Banner
          title={
            vault.rejected
              ? 'Вход не удался'
              : vault.own
                ? `Сундук${where} едет с другого вашего компьютера`
                : vault.recovering
                  ? 'Ищем участников сундука'
                  : 'Ждём, пока вас пустят'
          }
          action={!vault.own && remove(vault.rejected ? 'Понятно' : 'Отменить')}
        >
          <Text size="s" tone={vault.rejected ? 'danger' : 'default'}>
            {vault.rejected ||
              (vault.own
                ? 'Подтверждать ничего не нужно: откройте Секретницу на том компьютере, где он уже есть.'
                : vault.recovering
                  ? 'Слова приняты. Осталось, чтобы кто-нибудь из участников открыл Секретницу.'
                  : `Попросите пригласившего нажать «Пустить» у «${vault.name || 'новое устройство'}».`)}
          </Text>
        </Banner>
      </div>
    )

  return (
    <div data-role="revoked">
      <Banner
        tone="danger"
        title={
          vault.revoked
            ? where
              ? `Доступ к сундуку${where} отозван`
              : 'Доступ к общему сундуку отозван'
            : where
              ? `Сундук${where} переехал без вас`
              : 'Общий сундук переехал без вас'
        }
        action={remove('Убрать')}
      >
        <Text size="s">
          {vault.revoked
            ? 'Его записи стёрты с этого устройства. Личные записи на месте.'
            : 'Пока устройство было не в сети, сундук переехал в новую базу, а ключа для этого устройства там нет. Личные записи на месте.'}{' '}
          Чтобы вернуться, попросите новое приглашение.
        </Text>
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault()
            void act(() => api.rejoin(vault.scope, code.trim(), name.trim()), 'Заявка отправлена: ждём, пока вас пустят')
          }}
        >
          <InviteField name="rejoinCode" placeholder="Код приглашения" value={code} onChange={setCode} />
          <Input name="rejoinName" placeholder="Ваше имя: «Мария, ноутбук»" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="rejoin">
            Войти
          </Button>
        </form>
      </Banner>
    </div>
  )
}
