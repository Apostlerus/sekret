import { useState } from 'react'
import { PinFields, pinProblem } from '@/entities/pin'
import { api, type VaultInfo } from '@/shared/api'
import { Button, Input, LockIcon, Text } from '@/shared/ui'
import s from './OpenVault.module.css'

// Первый запуск: пин-код этого устройства, затем создать свой сундук или войти в чужой по приглашению
export function OpenVault({ onOpen }: { onOpen: (info: VaultInfo) => void }) {
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [invite, setInvite] = useState('')
  // Как это устройство увидят в списке участников и в «Пустить?»
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const open = async (code?: string) => {
    const problem = pinProblem(pin, repeat)
    if (problem) return setError(problem)
    if (code && !name.trim()) return setError('Напишите имя: по нему пригласивший поймёт, что пускает вас')
    setBusy(true)
    setError('')
    try {
      onOpen(await api.open(code ? { pin, invite: code, name } : { pin, name }))
    } catch (e) {
      setError(String(e))
      setBusy(false)
    }
  }

  return (
    <div className={s.root}>
      <Input name="name" placeholder="Ваше имя и устройство: «Мария, ноутбук»" value={name} onChange={(e) => setName(e.target.value)} />
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} />
      <Button variant="primary" size="l" block icon={<LockIcon />} disabled={busy} onClick={() => open()} data-role="create">
        Создать сундук
      </Button>
      <Text tone="muted" size="s" className={s.or}>
        или войти по приглашению
      </Text>
      <form
        className={s.join}
        onSubmit={(e) => {
          e.preventDefault()
          void open(invite.trim())
        }}
      >
        <Input mono placeholder="Код приглашения" value={invite} onChange={(e) => setInvite(e.target.value)} name="invite" />
        <Button type="submit" disabled={busy || invite.trim().length === 0} data-role="join">
          Войти
        </Button>
      </form>
      {error && <Text tone="danger">{error}</Text>}
    </div>
  )
}
