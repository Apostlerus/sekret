import { useState } from 'react'
import { useCopy } from '@/shared/lib'
import { EyeIcon, EyeOffIcon, IconButton, Text } from '@/shared/ui'
import s from './Secrets.module.css'

// Логин: щелчок копирует
export function CopyLogin({ login }: { login: string }) {
  const copy = useCopy()
  if (!login) return <Text tone="muted">—</Text>
  return (
    <button type="button" className={s.copy} title="Скопировать логин" onClick={() => copy(login, 'Логин')} data-role="login">
      <Text truncate>{login}</Text>
    </button>
  )
}

// Пароль: точками, щелчок копирует; глаз показывает сам пароль
export function CopyPassword({ password }: { password: string }) {
  const copy = useCopy()
  const [shown, setShown] = useState(false)
  return (
    <span className={s.password}>
      <button type="button" className={s.copy} title="Скопировать пароль" onClick={() => copy(password, 'Пароль')} data-role="password">
        <Text truncate mono={shown} className={shown ? undefined : s.dots}>
          {shown ? password : '••••••••'}
        </Text>
      </button>
      <IconButton size="s" label={shown ? 'Скрыть пароль' : 'Показать пароль'} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? <EyeOffIcon /> : <EyeIcon />}
      </IconButton>
    </span>
  )
}
