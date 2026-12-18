import { useState } from 'react'
import { useVault } from '@/entities/vault'
import { api } from '@/shared/api'
import { Banner, Button, Dialog, DialogActions, Text, useToast } from '@/shared/ui'
import s from './Handover.module.css'

const day = (at: number) => new Date(at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
const SEEN = 'sekret.recoveredSeen'

// Полосы о правах админа: можно заявить, заявка ждёт, нужен помощник, права восстановлены по листу
export function HandoverBanners() {
  const { info, refresh } = useVault()
  const toast = useToast()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [seen, setSeen] = useState(localStorage.getItem(SEEN))
  const admin = info?.admin
  if (!admin || info?.revoked || info?.orphan) return null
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
          title="Админ давно не появлялся"
          action={
            <Button onClick={() => setAsking(true)} data-role="claim">
              Принять права админа
            </Button>
          }
        >
          <Text size="s">Срок, который он задал, прошёл: вы можете стать админом.</Text>
        </Banner>
      )}
      {claim?.ahead && !claim.mine && (
        <Banner tone="danger" title="Часы помощника спешат">
          <Text size="s">Заявка на права админа помечена временем, которое ещё не наступило. Спросите у того, кто её подал, и у админа.</Text>
        </Banner>
      )}
      {claim && !claim.mine && (
        <Banner title={`${claim.name || 'Помощник'}: заявка на права админа`}>
          <Text size="s">Админ давно не появлялся. Передача — не раньше {day(claim.readyAt)}. Если админ откроет Секретницу, заявка снимется сама.</Text>
        </Banner>
      )}
      {claim?.mine && (
        <Banner
          title="Вы заявили права админа"
          action={
            <Button
              variant="primary"
              disabled={busy || !claim.ready || !claim.witness}
              onClick={() => act(api.confirmClaim, 'Теперь вы админ. Сундук переехал в новую базу')}
              data-role="claim-confirm"
            >
              Стать админом
            </Button>
          }
        >
          <Text size="s">
            {!claim.ready
              ? `Подтвердить можно с ${day(claim.readyAt)}. Если админ откроет Секретницу раньше, заявка снимется.`
              : claim.witness
                ? 'Четырнадцать дней прошли, админ не появился.'
                : 'Четырнадцать дней прошли. Осталось дождаться, когда кто-нибудь ещё из участников откроет Секретницу: он заверит срок по своим часам.'}
          </Text>
        </Banner>
      )}
      {admin.needHelper && (
        <Banner tone="danger" title="Назначьте помощника">
          <Text size="s">
            Прежний админ пропал, и права перешли к вам. Чтобы сундук не остался без хозяина снова, назначьте помощника в «Участниках» или пригласите человека.
          </Text>
        </Banner>
      )}
      {recovered && seen !== recovered.key && (
        <Banner
          title={recovered.oldMe ? 'Это устройство больше не админ' : 'Права админа восстановлены по листу'}
          action={
            <Button
              variant="ghost"
              onClick={() => {
                localStorage.setItem(SEEN, recovered.key)
                setSeen(recovered.key)
              }}
              data-role="recovered-seen"
            >
              Понятно
            </Button>
          }
        >
          <Text size="s">
            Админ теперь «{recovered.name || 'новое устройство'}».{' '}
            {recovered.oldMe
              ? 'Если это были не вы, лист восстановления попал в чужие руки: предупредите команду.'
              : `Прежнее устройство «${recovered.oldName || 'без имени'}» стало участником. Если компьютер потерян, админ отзывает его в «Участниках».`}
          </Text>
        </Banner>
      )}
      {asking && (
        <Dialog title="Принять права админа?" onClose={() => setAsking(false)}>
          <Text>
            Заявку увидят все участники. Через 14 дней вы подтвердите её и станете админом, а прежний админ — участником. Если он откроет Секретницу раньше,
            заявка снимется.
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setAsking(false)
                void act(api.claim, 'Заявка подана')
              }}
              data-role="claim-send"
            >
              Подать заявку
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  )
}
