import { useEffect, useRef, useState } from 'react'
import { pauseText, PinFields, pinProblem, wrongPinText } from '@/entities/pin'
import { api, type VaultInfo } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, LockIcon, PasswordInput, Spinner, Text, useToast } from '@/shared/ui'
import s from './Unlock.module.css'

// Ввод пин-кода. Длина известна — проверяем сразу после последнего знака, «Открыть» жать не надо. После десяти неверных подряд — пауза, растёт ступенями: кнопка ждёт, пока она пройдёт
export function UnlockForm({ onUnlock, initialWait = 0 }: { onUnlock: (info: VaultInfo) => void; initialWait?: number }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Ядро ответило. До этого пин-код уже принимаем: проверит, как только загрузится
  const [ready, setReady] = useState(false)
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
      // Открыли: поле остаётся закрытым для ввода, пока не сменится экран
      if (res.ok) return onUnlock(res.info)
      running.current = false
      setBusy(false)
      setPin('')
      typed.current = ''
      if (res.wait) setUntil(Date.now() + res.wait)
      setError(wrongPinText(res))
    } catch (err) {
      running.current = false
      setBusy(false)
      setError(String(err))
    }
  }

  const change = (raw: string) => {
    // Идёт проверка — больше не вводят; длина известна — лишние знаки не принимаем
    if (running.current) return
    const signs = [...raw.normalize('NFC')]
    const value = size.current && signs.length > size.current ? signs.slice(0, size.current).join('') : raw
    // Стирают лишнее — не проверяем: только когда знаков прибавилось
    const full = value.length > pin.length && [...value.normalize('NFC')].length === size.current
    setPin(value)
    typed.current = value
    if (full) void submit(value)
  }

  useEffect(() => {
    api.status().then(
      (st) => {
        setReady(true)
        size.current = st.size
        if (st.wait) setUntil(Date.now() + st.wait)
        // Набрали раньше, чем узнали длину
        const signs = [...typed.current.normalize('NFC')]
        if (!st.size || signs.length < st.size) return
        const value = signs.slice(0, st.size).join('')
        setPin(value)
        void submit(value)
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
      <PasswordInput autoFocus name="pin" placeholder={t('Пин-код')} autoComplete="off" value={pin} readOnly={busy} onChange={(e) => change(e.target.value)} />
      <Button type="submit" variant="primary" icon={busy ? <Spinner /> : <LockIcon />} disabled={busy || !!wait || pin.length === 0} data-role="unlock">
        {wait ? t('Подождите {time}', { time: pauseText(wait) }) : busy ? (ready ? t('Проверяем…') : t('Запускаем…')) : t('Открыть')}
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
        {t('Задать пин-код')}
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
        {t('Забыли пин-код?')}
      </Button>
      {open && (
        <Dialog title={t('Забыли пин-код')} onClose={() => setOpen(false)}>
          <Text>
            {t(
              'Пин-код не восстановить: им зашифрован сундук на этом устройстве. Можно стереть сундук отсюда и войти заново по приглашению — общие записи вернутся от команды.'
            )}
          </Text>
          <Text tone="danger">{t('Личные записи этого устройства пропадут насовсем.')}</Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('Отмена')}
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
              {t('Стереть с этого устройства')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
