import { useState } from 'react'
import { InviteField } from '@/entities/invite'
import { isOpen, useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { quoted, t, tr } from '@/shared/i18n'
import { Banner, Button, Input, Text, useToast } from '@/shared/ui'
import s from './RevokedBanner.module.css'

// Сундуки, которых пока нет на экране: ждём входа, доступ отозвали, сундук переехал без ключа для этого устройства или
// не открылся. Остальные сундуки и личные записи при этом на месте
export function RevokedBanner() {
  const { all } = useVault()
  return all.filter((v) => !isOpen(v)).map((v) => <VaultNotice key={v.scope} vault={v} where={all.length > 1 && v.title ? ' ' + quoted(v.title) : ''} />)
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
      <Button variant="ghost" disabled={busy} onClick={() => act(() => api.vaultRemove(vault.scope), t('Сундук убран'))} data-role="vault-drop">
        {label}
      </Button>
    )

  if (vault.broken)
    return (
      <div data-role="vault-notice">
        <Banner tone="danger" title={t('Сундук{where} не открылся', { where })}>
          <Text size="s">{t('Остальное работает. Перезапустите Секретницу.')}</Text>
        </Banner>
      </div>
    )
  if (vault.waiting)
    return (
      <div data-role="vault-notice">
        <Banner
          title={
            vault.rejected
              ? t('Вход не удался')
              : vault.own
                ? t('Сундук{where} едет с другого вашего компьютера', { where })
                : vault.recovering
                  ? t('Ищем участников сундука')
                  : t('Ждём, пока вас пустят')
          }
          action={!vault.own && remove(vault.rejected ? t('Понятно') : t('Отменить'))}
        >
          <Text size="s" tone={vault.rejected ? 'danger' : 'default'}>
            {(vault.rejected && tr(vault.rejected)) ||
              (vault.own
                ? t('Подтверждать ничего не нужно: откройте Секретницу на том компьютере, где он уже есть.')
                : vault.recovering
                  ? t('Слова приняты. Осталось, чтобы кто-нибудь из участников открыл Секретницу.')
                  : t('Попросите пригласившего нажать «Пустить» у «{name}».', { name: vault.name || t('новое устройство') }))}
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
              ? t('Доступ к сундуку{where} отозван', { where })
              : t('Доступ к общему сундуку отозван')
            : where
              ? t('Сундук{where} переехал без вас', { where })
              : t('Общий сундук переехал без вас')
        }
        action={remove(t('Убрать'))}
      >
        <Text size="s">
          {t('{text} Чтобы вернуться, попросите новое приглашение.', {
            text: vault.revoked
              ? t('Его записи стёрты с этого устройства. Личные записи на месте.')
              : t('Пока устройство было не в сети, сундук переехал в новую базу, а ключа для этого устройства там нет. Личные записи на месте.')
          })}
        </Text>
        <form
          className={s.form}
          onSubmit={(e) => {
            e.preventDefault()
            void act(() => api.rejoin(vault.scope, code.trim(), name.trim()), t('Заявка отправлена: ждём, пока вас пустят'))
          }}
        >
          <InviteField name="rejoinCode" placeholder={t('Код приглашения')} value={code} onChange={setCode} />
          <Input name="rejoinName" placeholder={t('Ваше имя: «Мария, ноутбук»')} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="rejoin">
            {t('Войти')}
          </Button>
        </form>
      </Banner>
    </div>
  )
}
