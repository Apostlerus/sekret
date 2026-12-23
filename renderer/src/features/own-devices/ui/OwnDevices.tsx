import { useCallback, useEffect, useState } from 'react'
import { InviteField, InviteQr } from '@/entities/invite'
import { useVault } from '@/entities/vault'
import { api, type OwnDevice } from '@/shared/api'
import { dateTime, quoted, t, tr } from '@/shared/i18n'
import { useCopy } from '@/shared/lib'
import { Button, CopyIcon, Dialog, DialogActions, Input, PlusIcon, Text, useToast } from '@/shared/ui'
import s from './OwnDevices.module.css'

// «Мои устройства»: личные записи на всех своих компьютерах. Новый добавляют кодом, потерянный отключают
export function OwnDevices() {
  const { info, refresh } = useVault()
  const toast = useToast()
  const [devices, setDevices] = useState<OwnDevice[]>([])
  const [code, setCode] = useState<{ code: string; expires: number } | null>(null)
  const [joining, setJoining] = useState(false)
  const [removing, setRemoving] = useState<OwnDevice | null>(null)
  const [busy, setBusy] = useState(false)
  const mine = info?.mine

  const load = useCallback(async () => setDevices(await api.devices()), [])
  // info меняется с каждым обновлением ядра: новое устройство появится в списке само
  useEffect(() => {
    load().catch((e) => toast(String(e)))
  }, [load, toast, info])

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await fn()
      await refresh()
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  if (mine?.joining)
    return (
      <div className={s.column} data-role="device-joining">
        <Text tone={mine.joining.rejected ? 'danger' : 'default'}>
          {mine.joining.rejected
            ? t('Подключиться не удалось. ') + tr(mine.joining.rejected)
            : t('Ждём другой компьютер: откройте на нём Секретницу и нажмите «Подключить» у «{name}».', { name: mine.joining.name || t('новое устройство') })}
        </Text>
        <div className={s.actions}>
          <Button disabled={busy} onClick={() => act(api.deviceJoinCancel)} data-role="device-join-cancel">
            {mine.joining.rejected ? t('Понятно') : t('Отменить')}
          </Button>
        </div>
      </div>
    )

  return (
    <div className={s.column}>
      <Text tone="muted" size="s">
        {t(
          'Личные записи видны на всех ваших компьютерах и больше нигде: у команды их нет. К вашим сундукам новый компьютер подключится сам, с вашими ролями.'
        )}
      </Text>
      <div data-role="device-list">
        {devices.map((d) => (
          <div key={d.key} className={s.row} data-device={d.key}>
            <div className={s.who}>
              <Text truncate>
                {d.name || t('без имени')}
                {d.me ? t(' (этот компьютер)') : ''}
              </Text>
              {(d.moving || !d.inShared || d.missing.length > 0) && (
                <Text tone="muted" size="s">
                  {d.moving
                    ? t('получит новый ключ, когда появится в сети')
                    : !d.inShared
                      ? t('первого сундука этого компьютера на нём нет')
                      : t('ещё не дошли сундуки: ') + d.missing.map((title) => quoted(title || t('без названия'))).join(', ')}
                </Text>
              )}
            </div>
            {d.me ? (
              <span />
            ) : (
              <Button variant="risky" onClick={() => setRemoving(d)} data-role="device-remove">
                {t('Отключить')}
              </Button>
            )}
          </div>
        ))}
      </div>
      <div className={s.actions}>
        <Button
          icon={<PlusIcon />}
          disabled={busy || devices.length === 0}
          onClick={() => act(async () => setCode(await api.deviceInvite()))}
          data-role="device-add"
        >
          {t('Добавить компьютер')}
        </Button>
        {devices.length < 2 && (
          <Button variant="ghost" onClick={() => setJoining(true)} data-role="device-join-show">
            {t('У меня есть код')}
          </Button>
        )}
      </div>
      {code && <CodeDialog code={code} onClose={() => setCode(null)} />}
      {joining && <JoinDialog onClose={() => setJoining(false)} />}
      {removing && (
        <Dialog title={t('Отключить: ') + (removing.name || t('без имени'))} onClose={() => setRemoving(null)}>
          <Text data-role="device-remove-warning">
            {t(
              'Записи на нём сотрутся, как только он выйдет в сеть. Если компьютер украли, смените и сами пароли: всё, что на нём было, появится во вкладке «Что сменить».'
            )}
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              {t('Отмена')}
            </Button>
            <Button
              variant="danger"
              data-role="device-remove-confirm"
              onClick={() => {
                const d = removing
                setRemoving(null)
                void act(async () => {
                  const { ask } = await api.deviceRevoke(d.key)
                  toast(
                    ask.length > 0
                      ? t('От личных записей отключён. Из сундуков его отзовёт админ или помощник, скажите им: {ask}', {
                          ask: ask.map((t) => quoted(t)).join(', ')
                        })
                      : t('Компьютер отключён')
                  )
                })
              }}
            >
              {t('Отключить')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </div>
  )
}

function CodeDialog({ code, onClose }: { code: { code: string; expires: number }; onClose: () => void }) {
  const copy = useCopy()
  return (
    <Dialog title={t('Добавить свой компьютер')} onClose={onClose}>
      <Text>
        {t(
          'Поставьте Секретницу на новый компьютер, выберите «Есть приглашение» и введите этот код или наведите камеру на QR-код. Потом закройте здесь настройки и нажмите «Подключить» над списком записей.'
        )}
      </Text>
      <InviteQr code={code.code} />
      <Input mono readOnly value={code.code} name="deviceCode" onFocus={(e) => e.target.select()} />
      <Text tone="danger" size="s">
        {t('Код и QR только для вас: никому их не отправляйте и не показывайте, они ведут к личным записям.')}
      </Text>
      <Text tone="muted" size="s">
        {t('Если Секретница на том компьютере уже стоит, введите код в её «Настройках», на вкладке «Устройства», по кнопке «У меня есть код».')}
      </Text>
      <Text tone="muted" size="s">
        {t('Действует до {dateTime}, один раз.', { dateTime: dateTime(code.expires) })}
      </Text>
      <DialogActions>
        <Button variant="ghost" onClick={onClose} data-role="device-code-close">
          {t('Закрыть')}
        </Button>
        <Button variant="primary" icon={<CopyIcon />} onClick={() => copy(code.code, t('Код'))} data-role="device-code-copy">
          {t('Скопировать')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// Секретница на этом компьютере уже есть: подключить её к личным записям другого своего компьютера
function JoinDialog({ onClose }: { onClose: () => void }) {
  const { refresh } = useVault()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const join = async () => {
    setBusy(true)
    setError('')
    try {
      await api.deviceJoin(code.trim())
      await refresh()
      onClose()
    } catch (e) {
      setError(String(e))
      setBusy(false)
    }
  }
  return (
    <Dialog title={t('Подключить этот компьютер')} onClose={onClose}>
      <form
        className={s.column}
        onSubmit={(e) => {
          e.preventDefault()
          void join()
        }}
      >
        <Text>{t('На другом своём компьютере откройте «Настройки», вкладку «Устройства», и нажмите «Добавить компьютер». Код введите сюда.')}</Text>
        <InviteField name="deviceJoinCode" placeholder={t('my-… или снимок QR (Ctrl+V)')} value={code} onChange={setCode} autoFocus />
        <Text tone="muted" size="s">
          {t('Личные записи двух компьютеров сложатся вместе, повторов не будет. Сундуки обоих компьютеров появятся на обоих.')}
        </Text>
        {error && (
          <Text tone="danger" size="s" data-role="device-join-error">
            {error}
          </Text>
        )}
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            {t('Отмена')}
          </Button>
          <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="device-join">
            {t('Подключить')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
