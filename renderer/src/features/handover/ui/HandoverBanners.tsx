import { useState } from 'react'
import { useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { locale, t } from '@/shared/i18n'
import { Banner, Button, Dialog, DialogActions, Text, useToast } from '@/shared/ui'
import s from './Handover.module.css'

const day = (at: number) => new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' })
const SEEN = 'sekret.recoveredSeen'

// Полосы о правах админа: можно заявить, заявка ждёт, нужен помощник, права восстановлены по листу. У каждого сундука свои
export function HandoverBanners() {
  const { vaults } = useVault()
  return vaults.map((v) => <VaultHandover key={v.scope} vault={v} where={vaults.length > 1 ? v.label : ''} />)
}

function VaultHandover({ vault, where }: { vault: Vault; where: string }) {
  const { refresh } = useVault()
  const titled = (title: string) => (where ? `${where}: ${title[0].toLowerCase()}${title.slice(1)}` : title)
  const seenKey = vault.scope === 'shared' ? SEEN : `${SEEN}:${vault.scope}`
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [seen, setSeen] = useState(localStorage.getItem(seenKey))
  const admin = vault.admin
  if (!admin) return null
  const { claim, recovered } = admin

  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await fn()
      toast(done)
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
      await refresh()
    }
  }

  return (
    <div className={s.root} data-role="handover">
      {admin.canClaim && (
        <Banner
          title={titled(t('Админ давно не появлялся'))}
          action={
            <Button onClick={() => setAsking(true)} data-role="claim">
              {t('Принять права админа')}
            </Button>
          }
        >
          <Text size="s">{t('Срок, который он задал, прошёл: вы можете стать админом.')}</Text>
        </Banner>
      )}
      {claim?.ahead && !claim.mine && (
        <Banner tone="danger" title={titled(t('Часы помощника спешат'))}>
          <Text size="s">{t('Заявка на права админа помечена временем, которое ещё не наступило. Спросите у того, кто её подал, и у админа.')}</Text>
        </Banner>
      )}
      {claim && !claim.mine && (
        <Banner title={(where ? where + ': ' : '') + t('{name}: заявка на права админа', { name: claim.name || t('Помощник') })}>
          <Text size="s">
            {t('Админ давно не появлялся. Передача — не раньше {day}. Если админ откроет Секретницу, заявка снимется сама.', { day: day(claim.readyAt) })}
          </Text>
        </Banner>
      )}
      {claim?.mine && (
        <Banner
          title={titled(t('Вы заявили права админа'))}
          action={
            <Button
              variant="primary"
              disabled={busy || !claim.ready || !claim.witness}
              onClick={() => act(() => api.confirmClaim(vault.scope), t('Теперь вы админ. Сундук переехал в новую базу'))}
              data-role="claim-confirm"
            >
              {t('Стать админом')}
            </Button>
          }
        >
          <Text size="s">
            {!claim.ready
              ? t('Подтвердить можно с {day}. Если админ откроет Секретницу раньше, заявка снимется.', { day: day(claim.readyAt) })
              : claim.witness
                ? t('Четырнадцать дней прошли, админ не появился.')
                : t('Четырнадцать дней прошли. Осталось дождаться, когда кто-нибудь ещё из участников откроет Секретницу: он заверит срок по своим часам.')}
          </Text>
        </Banner>
      )}
      {admin.needHelper && (
        <Banner tone="danger" title={titled(t('Назначьте помощника'))}>
          <Text size="s">
            {t(
              'Прежний админ пропал, и права перешли к вам. Чтобы сундук не остался без хозяина снова, назначьте помощника в «Участниках» или пригласите человека.'
            )}
          </Text>
        </Banner>
      )}
      {recovered && seen !== recovered.key && (
        <Banner
          title={titled(recovered.oldMe ? t('Это устройство больше не админ') : t('Права админа восстановлены по листу'))}
          action={
            <Button
              variant="ghost"
              onClick={() => {
                localStorage.setItem(seenKey, recovered.key)
                setSeen(recovered.key)
              }}
              data-role="recovered-seen"
            >
              {t('Понятно')}
            </Button>
          }
        >
          <Text size="s">
            {t('Админ теперь «{name}». {text}', {
              name: recovered.name || t('новое устройство'),
              text: recovered.oldMe
                ? t('Если это были не вы, лист восстановления попал в чужие руки: предупредите команду.')
                : t('Прежнее устройство «{oldName}» стало участником. Если компьютер потерян, админ отзывает его в «Участниках».', {
                    oldName: recovered.oldName || t('без имени')
                  })
            })}
          </Text>
        </Banner>
      )}
      {asking && (
        <Dialog title={t('Принять права админа?')} onClose={() => setAsking(false)}>
          <Text>
            {t(
              'Заявку увидят все участники. Через 14 дней вы подтвердите её и станете админом, а прежний админ — участником. Если он откроет Секретницу раньше, заявка снимется.'
            )}
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              {t('Отмена')}
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setAsking(false)
                void act(() => api.claim(vault.scope), t('Заявка подана'))
              }}
              data-role="claim-send"
            >
              {t('Подать заявку')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  )
}
