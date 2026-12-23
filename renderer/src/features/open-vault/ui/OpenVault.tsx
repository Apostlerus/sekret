import { useState, type FormEvent } from 'react'
import { InviteField } from '@/entities/invite'
import { PinFields, pinProblem } from '@/entities/pin'
import { api, type VaultInfo } from '@/shared/api'
import { msg, t } from '@/shared/i18n'
import { Button, Choice, Input, InviteIcon, LockIcon, RestoreIcon, Text, TextArea } from '@/shared/ui'
import type { Way } from '../model/way'
import s from './OpenVault.module.css'

const SUBMIT: Record<Way, string> = { invite: msg('Войти'), create: msg('Создать сундук'), recover: msg('Восстановить') }
const ROLE: Record<Way, string> = { invite: 'join', create: 'create', recover: 'recover' }

// Первый запуск. Сначала один вопрос — как начать, потом только поля для этого ответа.
// Набранное имя и пин-код остаются, если вернуться к вопросу и ответить иначе
export function OpenVault({ way, onWay, onOpen }: { way: Way | null; onWay: (way: Way | null) => void; onOpen: (info: VaultInfo) => void }) {
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [invite, setInvite] = useState('')
  const [words, setWords] = useState('')
  // Как это устройство увидят в списке участников и в «Пустить?»
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const go = (next: Way | null) => {
    setError('')
    onWay(next)
  }

  if (!way)
    return (
      <div className={s.root} data-role="ways">
        <Choice
          icon={<InviteIcon />}
          title={t('Есть приглашение')}
          note={t('Код от коллеги или с вашего компьютера')}
          onClick={() => go('invite')}
          data-role="way-invite"
        />
        <Choice
          icon={<LockIcon />}
          title={t('Создать сундук')}
          note={t('Вы первый, остальных пригласите потом')}
          onClick={() => go('create')}
          data-role="way-create"
        />
        {/* Название печатается на самом листе восстановления (features/recovery-sheet): менять только вместе с ним */}
        <Choice
          icon={<RestoreIcon />}
          title={t('Восстановить по листу')}
          note={t('24 слова, если прежний компьютер потерян')}
          onClick={() => go('recover')}
          data-role="way-recover"
        />
      </div>
    )

  const code = invite.trim()
  const sheet = words.trim()
  const empty = (way === 'invite' && !code) || (way === 'recover' && !sheet)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (way !== 'create' && !name.trim())
      return setError(way === 'invite' ? t('Напишите имя: по нему пригласивший поймёт, что пускает вас') : t('Напишите имя: так вас увидят участники'))
    const problem = pinProblem(pin, repeat)
    if (problem) return setError(problem)
    setBusy(true)
    setError('')
    try {
      onOpen(await api.open(way === 'invite' ? { pin, invite: code, name } : way === 'recover' ? { pin, words: sheet, name } : { pin, name }))
    } catch (err) {
      setError(String(err))
      setBusy(false)
    }
  }

  return (
    <form className={s.root} onSubmit={submit} data-role={'form-' + way}>
      {way === 'invite' && (
        <>
          <InviteField placeholder={t('Код приглашения')} value={invite} onChange={setInvite} name="invite" autoFocus />
          <Text tone="muted" size="s">
            {t('Вместо кода подойдёт QR: снимок (Ctrl+V в поле) или камера.')}
          </Text>
        </>
      )}
      {way === 'recover' && (
        <>
          <TextArea
            name="words"
            rows={4}
            placeholder={t('24 слова с листа по порядку, через пробел')}
            spellCheck={false}
            autoComplete="off"
            value={words}
            onChange={(e) => setWords(e.target.value)}
            autoFocus
          />
          <Text tone="muted" size="s">
            {t('Кто-нибудь из участников должен быть в сети: сундук придёт от него.')}
          </Text>
        </>
      )}
      <Input
        name="name"
        placeholder={t('Ваше имя и устройство: «Мария, ноутбук»')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus={way === 'create'}
      />
      <PinFields pin={pin} repeat={repeat} onPin={setPin} onRepeat={setRepeat} />
      {error && (
        <Text tone="danger" data-role="open-error">
          {error}
        </Text>
      )}
      <div className={s.actions}>
        <Button variant="ghost" disabled={busy} onClick={() => go(null)} data-role="way-back">
          {t('Назад')}
        </Button>
        <Button type="submit" variant="primary" icon={<LockIcon />} disabled={busy || empty} data-role={ROLE[way]}>
          {t(SUBMIT[way])}
        </Button>
      </div>
    </form>
  )
}
