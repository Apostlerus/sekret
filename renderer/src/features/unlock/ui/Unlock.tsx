import { useEffect, useState } from 'react'
import { PinFields, pinProblem } from '@/entities/pin'
import { api, type VaultInfo } from '@/shared/api'
import { Button, Dialog, DialogActions, LockIcon, PasswordInput, Text, useToast } from '@/shared/ui'
import s from './Unlock.module.css'

const seconds = (ms: number) => Math.ceil(ms / 1000)

// Ввод пин-кода. После пяти неверных — пауза: кнопка ждёт, пока она пройдёт
export function UnlockForm({ onUnlock, initialWait = 0 }: { onUnlock: (info: VaultInfo) => void; initialWait?: number }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [until, setUntil] = useState(initialWait ? Date.now() + initialWait : 0)
  const [, tick] = useState(0)
  const wait = Math.max(0, until - Date.now())

  useEffect(() => {
    if (!wait) return
    const t = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [wait])

  return (
    <form
      className={s.root}
      data-role="unlock-form"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setError('')
        try {
          const res = await api.unlock(pin)
          if (res.ok) return onUnlock(res.info)
          setPin('')
          if (res.wait) setUntil(Date.now() + res.wait)
          setError(res.wait ? 'Неверный пин-код.' : `Неверный пин-код. Осталось попыток до паузы: ${res.left ?? 0}`)
        } catch (err) {
          setError(String(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <PasswordInput autoFocus name="pin" placeholder="Пин-код" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} />
      <Button type="submit" variant="primary" icon={<LockIcon />} disabled={busy || !!wait || pin.length === 0} data-role="unlock">
        {wait ? `Подождите ${seconds(wait)} с` : 'Открыть'}
      </Button>
      {error && (
        <Text tone="danger" size="s" className={s.wide} data-role="pin-error">
          {error}
        </Text>
      )}
    </form>
  )
}

// Сундук создан до пин-кода: задать пин-код. Ключ сундука на диске зашифруется им
export function SetPinForm({ onDone }: { onDone: (info: VaultInfo) => void }) {
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className={s.column}
      data-role="set-pin-form"
      onSubmit={async (e) => {
        e.preventDefault()
        const problem = pinProblem(pin, repeat)
        if (problem) return setError(problem)
        setBusy(true)
        setError('')
        try {
          onDone(await api.setPin(pin))
        } catch (err) {
          setError(String(err))
          setBusy(false)
        }
      }}
    >
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} />
      <Button type="submit" variant="primary" icon={<LockIcon />} disabled={busy} data-role="set-pin">
        Задать пин-код
      </Button>
      {error && (
        <Text tone="danger" size="s" data-role="pin-error">
          {error}
        </Text>
      )}
    </form>
  )
}

// «Забыли пин-код»: стереть сундук с этого устройства и начать заново
export function ForgotPin({ onReset }: { onReset: () => void }) {
  const toast = useToast()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="s" variant="ghost" onClick={() => setOpen(true)} data-role="forgot">
        Забыли пин-код?
      </Button>
      {open && (
        <Dialog title="Забыли пин-код" onClose={() => setOpen(false)}>
          <Text>
            Пин-код не восстановить: им зашифрован сундук на этом устройстве. Можно стереть сундук отсюда и войти заново по приглашению — общие записи
            вернутся от команды.
          </Text>
          <Text tone="danger">Личные записи этого устройства пропадут насовсем.</Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="primary"
              data-role="reset"
              onClick={async () => {
                try {
                  await api.reset()
                  setOpen(false)
                  onReset()
                } catch (err) {
                  toast(String(err))
                }
              }}
            >
              Стереть с этого устройства
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
