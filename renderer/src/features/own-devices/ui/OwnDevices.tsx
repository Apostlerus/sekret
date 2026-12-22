import { useCallback, useEffect, useState } from 'react'
import { InviteField, InviteQr } from '@/entities/invite'
import { useVault } from '@/entities/vault'
import { api, type OwnDevice } from '@/shared/api'
import { useCopy } from '@/shared/lib'
import { Button, CopyIcon, Dialog, DialogActions, Input, LetterBadge, PlusIcon, Text, useToast } from '@/shared/ui'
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
            ? 'Подключиться не удалось. ' + mine.joining.rejected
            : `Ждём другой компьютер: откройте на нём Секретницу и нажмите «Подключить» у «${mine.joining.name || 'новое устройство'}».`}
        </Text>
        <div className={s.actions}>
          <Button disabled={busy} onClick={() => act(api.deviceJoinCancel)} data-role="device-join-cancel">
            {mine.joining.rejected ? 'Понятно' : 'Отменить'}
          </Button>
        </div>
      </div>
    )

  return (
    <div className={s.column}>
      <Text tone="muted" size="s">
        Личные записи видны на всех ваших компьютерах и больше нигде: у команды их нет. К вашим сундукам новый компьютер подключится сам, с вашими ролями.
      </Text>
      <div data-role="device-list">
        {devices.map((d) => (
          <div key={d.key} className={s.row} data-device={d.key}>
            <LetterBadge text={d.name || '?'} personal />
            <div className={s.who}>
              <Text truncate>
                {d.name || 'без имени'}
                {d.me ? ' (этот компьютер)' : ''}
              </Text>
              {(d.moving || !d.inShared || d.missing.length > 0) && (
                <Text tone="muted" size="s">
                  {d.moving
                    ? 'получит новый ключ, когда появится в сети'
                    : !d.inShared
                      ? 'первого сундука этого компьютера на нём нет'
                      : 'ещё не дошли сундуки: ' + d.missing.map((t) => `«${t || 'без названия'}»`).join(', ')}
                </Text>
              )}
            </div>
            {d.me ? (
              <span />
            ) : (
              <Button variant="danger" onClick={() => setRemoving(d)} data-role="device-remove">
                Отключить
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
          Добавить компьютер
        </Button>
        {devices.length < 2 && (
          <Button variant="ghost" onClick={() => setJoining(true)} data-role="device-join-show">
            У меня есть код
          </Button>
        )}
      </div>
      {code && <CodeDialog code={code} onClose={() => setCode(null)} />}
      {joining && <JoinDialog onClose={() => setJoining(false)} />}
      {removing && (
        <Dialog title={'Отключить: ' + (removing.name || 'без имени')} onClose={() => setRemoving(null)}>
          <Text data-role="device-remove-warning">
            Записи на нём сотрутся, как только он выйдет в сеть. Если компьютер украли, смените и сами пароли: всё, что на нём было, появится во вкладке «Что
            сменить».
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Отмена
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
                      ? `От личных записей отключён. Из сундуков его отзовёт админ или помощник, скажите им: ${ask.map((t) => `«${t}»`).join(', ')}`
                      : 'Компьютер отключён'
                  )
                })
              }}
            >
              Отключить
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
    <Dialog title="Добавить свой компьютер" onClose={onClose}>
      <Text>
        Поставьте Секретницу на новый компьютер и введите этот код при первом запуске, в поле «Код приглашения», или наведите его камеру на QR-код. Потом
        закройте здесь настройки и нажмите «Подключить» над списком записей.
      </Text>
      <InviteQr code={code.code} />
      <Input mono readOnly value={code.code} name="deviceCode" onFocus={(e) => e.target.select()} />
      <Text tone="danger" size="s">
        Код и QR только для вас: никому их не отправляйте и не показывайте, они ведут к личным записям.
      </Text>
      <Text tone="muted" size="s">
        Если Секретница на том компьютере уже стоит, введите код в её «Настройках», в разделе «Мои устройства», по кнопке «У меня есть код».
      </Text>
      <Text tone="muted" size="s">
        Действует до {new Date(code.expires).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, один раз.
      </Text>
      <DialogActions>
        <Button variant="ghost" onClick={onClose} data-role="device-code-close">
          Закрыть
        </Button>
        <Button variant="primary" icon={<CopyIcon />} onClick={() => copy(code.code, 'Код')} data-role="device-code-copy">
          Скопировать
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
    <Dialog title="Подключить этот компьютер" onClose={onClose}>
      <form
        className={s.column}
        onSubmit={(e) => {
          e.preventDefault()
          void join()
        }}
      >
        <Text>На другом своём компьютере откройте «Настройки», раздел «Мои устройства», и нажмите «Добавить компьютер». Код введите сюда.</Text>
        <InviteField name="deviceJoinCode" placeholder="my-… или снимок QR (Ctrl+V)" value={code} onChange={setCode} autoFocus />
        <Text tone="muted" size="s">
          Личные записи двух компьютеров сложатся вместе, повторов не будет. Сундуки обоих компьютеров появятся на обоих.
        </Text>
        {error && (
          <Text tone="danger" size="s" data-role="device-join-error">
            {error}
          </Text>
        )}
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="device-join">
            Подключить
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
