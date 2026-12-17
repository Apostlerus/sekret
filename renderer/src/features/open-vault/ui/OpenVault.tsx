import { useState } from 'react'
import { api, type VaultInfo } from '@/shared/api'
import { Button, Input, LockIcon, Text } from '@/shared/ui'
import s from './OpenVault.module.css'

// Первый запуск: создать свой сундук или войти в чужой по приглашению
export function OpenVault({ onOpen }: { onOpen: (info: VaultInfo) => void }) {
  const [invite, setInvite] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const open = async (code?: string) => {
    setBusy(true)
    setError('')
    try {
      onOpen(await api.open(code))
    } catch (e) {
      setError(String(e))
      setBusy(false)
    }
  }

  return (
    <div className={s.root}>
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
        <Input mono placeholder="Приглашение — 128 знаков" value={invite} onChange={(e) => setInvite(e.target.value)} name="invite" />
        <Button type="submit" disabled={busy || invite.trim().length === 0} data-role="join">
          Войти
        </Button>
      </form>
      {error && <Text tone="danger">{error}</Text>}
    </div>
  )
}
