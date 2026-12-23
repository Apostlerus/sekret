import { useState } from 'react'
import { isTotp, spaced, useTotp } from '@/entities/entry'
import type { Field } from '@/shared/api'
import { useCopy, useCopySecret } from '@/shared/lib'
import { EyeIcon, EyeOffIcon, IconButton, Text } from '@/shared/ui'
import s from './Secrets.module.css'

// Открытое значение: щелчок копирует
export function CopyText({ value, label }: { value: string; label: string }) {
  const copy = useCopy({ entry: true })
  if (!value) return <Text tone="muted">—</Text>
  return (
    <button type="button" className={s.copy} title={'Скопировать: ' + label} onClick={() => copy(value, label)} data-role="copy">
      <Text truncate>{value}</Text>
    </button>
  )
}

// Скрытое значение: точками, щелчок копирует на время (срок — в «Настройках»); глаз показывает само значение
export function CopySecret({ value, label, role = 'secret' }: { value: string; label: string; role?: string }) {
  const copy = useCopySecret()
  const [shown, setShown] = useState(false)
  if (!value) return <Text tone="muted">—</Text>
  return (
    <span className={s.password}>
      <button type="button" className={s.copy} title={'Скопировать: ' + label} onClick={() => copy(value, label)} data-role={role}>
        <Text truncate mono={shown} className={shown ? undefined : s.dots}>
          {shown ? value : '••••••••'}
        </Text>
      </button>
      <IconButton size="s" label={shown ? 'Скрыть' : 'Показать'} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? <EyeOffIcon /> : <EyeIcon />}
      </IconButton>
    </span>
  )
}

// Код 2FA: нынешние цифры и сколько секунд им осталось, щелчок копирует
export function CopyTotp({ link, label = 'Код 2FA' }: { link: string; label?: string }) {
  const copy = useCopySecret()
  const now = useTotp(link)
  if (!now)
    return (
      <Text tone="danger" size="s">
        ключ 2FA не распознан
      </Text>
    )
  return (
    <span className={s.password} data-role="totp">
      <button type="button" className={s.copy} title={'Скопировать: ' + label} onClick={() => copy(now.code, label)} data-role="totp-copy">
        <Text mono>{spaced(now.code)}</Text>
      </button>
      <Text size="s" tone={now.left <= 5 ? 'danger' : 'muted'} className={s.left}>
        {now.left} с
      </Text>
    </span>
  )
}

// Логин: щелчок копирует
export function CopyLogin({ login }: { login: string }) {
  const copy = useCopy({ entry: true })
  if (!login) return <Text tone="muted">—</Text>
  return (
    <button type="button" className={s.copy} title="Скопировать логин" onClick={() => copy(login, 'Логин')} data-role="login">
      <Text truncate>{login}</Text>
    </button>
  )
}

// Пароль: точками, щелчок копирует; глаз показывает сам пароль
export const CopyPassword = ({ password }: { password: string }) => <CopySecret value={password} label="Пароль" role="password" />

// Свои поля записи под строкой: название слева, значение справа
export function FieldList({ fields }: { fields: Field[] }) {
  if (fields.length === 0) return null
  return (
    <dl className={s.fields} data-role="field-list">
      {fields.map((f, i) => (
        <div key={i} className={s.field}>
          <dt>
            <Text tone="muted" size="s" truncate>
              {f.name || 'без названия'}
            </Text>
          </dt>
          <dd>
            {isTotp(f) ? (
              <CopyTotp link={f.value} label={f.name || undefined} />
            ) : f.secret ? (
              <CopySecret value={f.value} label={f.name || 'Поле'} />
            ) : (
              <CopyText value={f.value} label={f.name || 'Поле'} />
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
