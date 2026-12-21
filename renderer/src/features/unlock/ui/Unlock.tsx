import { useEffect, useRef, useState } from 'react'
import { pauseText, PinFields, pinProblem, wrongPinText } from '@/entities/pin'
import { api, type VaultInfo } from '@/shared/api'
import { Button, Dialog, DialogActions, LockIcon, PasswordInput, Text, useToast } from '@/shared/ui'
import s from './Unlock.module.css'

// Ввод пин-кода. Длина известна — проверяем сразу после последнего знака, «Открыть» жать не надо. После десяти неверных подряд — пауза, растёт ступенями: кнопка ждёт, пока она пройдёт
export function UnlockForm({ onUnlock, initialWait = 0 }: { onUnlock: (info: VaultInfo) => void; initialWait?: number }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [until, setUntil] = useState(initialWait ? Date.now() + initialWait : 0)
  const [, tick] = useState(0)
  const size = useRef(0)
  const typed = useRef('')
  // Попытка идёт: привычный Enter вслед за последним знаком не должен стать второй попыткой
  const running = useRef(false)
  const wait = Math.max(0, until - Date.now())

  useEffect(() => {
    if (!wait) return
    const t = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [wait])

  const submit = async (value: string) => {
    if (running.current || !value || until > Date.now()) return
    running.current = true
    setBusy(true)
    setError('')
    try {
      const res = await api.unlock(value)
      if (res.ok) return onUnlock(res.info)
      setPin('')
      typed.current = ''
      if (res.wait) setUntil(Date.now() + res.wait)
      setError(wrongPinText(res))
    } catch (err) {
      setError(String(err))
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  const change = (value: string) => {
    // Стирают лишнее — не проверяем: только когда знаков прибавилось
    const full = value.length > pin.length && [...value.normalize('NFC')].length === size.current
    setPin(value)
    typed.current = value
    if (full) void submit(value)
  }

  useEffect(() => {
    api.status().then(
      (st) => {
        size.current = st.size
        // Набрали раньше, чем узнали длину
        if (st.size && [...typed.current.normalize('NFC')].length === st.size) void submit(typed.current)
      },
      () => {}
    )
    // Один раз при появлении замка
  }, [])

  return (
    <form
      className={s.root}
      data-role="unlock-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit(pin)
      }}
    >
      <PasswordInput autoFocus name="pin" placeholder="Пин-код" autoComplete="off" value={pin} onChange={(e) => change(e.target.value)} />
      <Button type="submit" variant="primary" icon={<LockIcon />} disabled={busy || !!wait || pin.length === 0} data-role="unlock">
        {wait ? `Подождите ${pauseText(wait)}` : busy ? 'Проверяем…' : 'Открыть'}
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
            Пин-код не восстановить: им зашифрован сундук на этом устройстве. Можно стереть сундук отсюда и войти заново по приглашению — общие записи вернутся
            от команды.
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
