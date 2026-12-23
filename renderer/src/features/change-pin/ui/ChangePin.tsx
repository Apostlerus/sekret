import { useState } from 'react'
import { PinFields, pinProblem, wrongPinText } from '@/entities/pin'
import { api } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, PasswordInput, Text, useToast } from '@/shared/ui'
import s from './ChangePin.module.css'

// Смена пин-кода этого устройства: старый, новый, ещё раз. Ключ сундука ядро перешифровывает новым пин-кодом,
// сундук на несколько секунд закрывается и открывается снова
export function ChangePin() {
  const toast = useToast()
  const [old, setOld] = useState('')
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const problem = old.length === 0 ? t('Введите нынешний пин-код') : pinProblem(pin, repeat)
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      const res = await api.changePin(old, pin)
      if (res.ok) {
        setOld('')
        setPin('')
        setRepeat('')
        toast(t('Пин-код сменён'))
      } else {
        setError(wrongPinText(res))
      }
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className={s.root}
      data-role="change-pin"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <PasswordInput name="oldPin" placeholder={t('Нынешний пин-код')} autoComplete="off" value={old} onChange={(e) => setOld(e.target.value)} />
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} />
      {error && (
        <Text tone="danger" data-role="change-pin-error">
          {error}
        </Text>
      )}
      <div>
        <Button type="submit" disabled={busy} data-role="change-pin-save">
          {busy ? t('Меняем…') : t('Сменить пин-код')}
        </Button>
      </div>
    </form>
  )
}
