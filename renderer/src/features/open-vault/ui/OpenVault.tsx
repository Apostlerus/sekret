import { useState } from 'react'
import { InviteField } from '@/entities/invite'
import { PinFields, pinProblem } from '@/entities/pin'
import { api, type VaultInfo } from '@/shared/api'
import { Button, Input, LockIcon, Text, TextArea } from '@/shared/ui'
import s from './OpenVault.module.css'

// Первый запуск: пин-код этого устройства, затем создать свой сундук, войти в чужой по приглашению
// или вернуть права админа по листу восстановления
export function OpenVault({ onOpen }: { onOpen: (info: VaultInfo) => void }) {
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [invite, setInvite] = useState('')
  // null — поле для слов листа ещё не раскрыто
  const [words, setWords] = useState<string | null>(null)
  // Как это устройство увидят в списке участников и в «Пустить?»
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const open = async ({ code, sheet }: { code?: string; sheet?: string } = {}) => {
    const problem = pinProblem(pin, repeat)
    if (problem) return setError(problem)
    if ((code || sheet) && !name.trim())
      return setError(code ? 'Напишите имя: по нему пригласивший поймёт, что пускает вас' : 'Напишите имя: так вас увидят участники')
    setBusy(true)
    setError('')
    try {
      onOpen(await api.open(code ? { pin, invite: code, name } : sheet ? { pin, words: sheet, name } : { pin, name }))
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
          void open({ code: invite.trim() })
        }}
      >
        <InviteField placeholder="Код приглашения" value={invite} onChange={setInvite} name="invite" />
        <Button type="submit" disabled={busy || invite.trim().length === 0} data-role="join">
          Войти
        </Button>
      </form>
      <Text tone="muted" size="s">
        Код с другого своего компьютера вводят сюда же: он начинается с «my-». Вместо кода подойдёт QR: снимок (Ctrl+V в поле) или камера.
      </Text>
      {words === null ? (
        <Button variant="ghost" onClick={() => setWords('')} data-role="recover-show">
          Восстановить по листу
        </Button>
      ) : (
        <form
          className={s.recover}
          onSubmit={(e) => {
            e.preventDefault()
            void open({ sheet: words })
          }}
        >
          <Text tone="muted" size="s">
            24 слова с листа восстановления по порядку, через пробел. Кто-нибудь из участников должен быть в сети.
          </Text>
          <TextArea name="words" rows={4} spellCheck={false} autoComplete="off" value={words} onChange={(e) => setWords(e.target.value)} autoFocus />
          <Button type="submit" disabled={busy || words.trim().length === 0} data-role="recover">
            Вернуть права админа
          </Button>
        </form>
      )}
      {error && <Text tone="danger">{error}</Text>}
    </div>
  )
}
