import { useEffect, useState } from 'react'
import { useVault } from '@/entities/vault'
import { api, type Elsewhere, type Member, type Scope } from '@/shared/api'
import { Button, Checkbox, Dialog, DialogActions, Text, useToast } from '@/shared/ui'
import { plural } from '../lib/plural'
import s from './Members.module.css'

interface Props {
  scope: Scope
  member: Member
  // Сколько его устройств в этом сундуке
  devices: number
  // Сундуков несколько: искать его и в остальных
  many: boolean
  onClose: () => void
  onRevoke: (all: boolean, also: { scope: Scope; key: string }[]) => void
}

const NOBODY: Elsewhere = { found: [], unsure: [] }

// Отзыв доступа: из этого сундука и, на выбор, из остальных, где есть тот же человек.
// Узнанные по знаку отмечены сразу, похожих по имени отмечает сам админ
export function RevokeDialog({ scope, member, devices, many, onClose, onRevoke }: Props) {
  const { entries } = useVault()
  const toast = useToast()
  const [there, setThere] = useState<Elsewhere | null>(many ? null : NOBODY)
  const [take, setTake] = useState<string[]>([])

  useEffect(() => {
    if (!many) return
    api
      .elsewhere(scope, member.key)
      .then((r) => {
        setThere(r)
        setTake(r.found.filter((f) => f.sure && f.may === 'yes').map((f) => f.key))
      })
      .catch((e) => {
        setThere(NOBODY)
        toast('Поискать в остальных сундуках не вышло: ' + e)
      })
  }, [])

  const found = there?.found ?? []
  const mine = found.filter((f) => f.may === 'yes')
  const chosen = mine.filter((f) => take.includes(f.key))
  const titles = (may: string) => [...new Set(found.filter((f) => f.may === may).map((f) => `«${f.title}»`))].join(', ')
  const scopes = new Set([scope, ...chosen.map((f) => f.scope)])
  const seen = entries.filter((e) => scopes.has(e.scope)).length

  return (
    <Dialog title={'Отозвать доступ: ' + (member.name || 'устройство ' + member.key.slice(0, 8))} onClose={onClose}>
      <Text data-role="revoke-warning">
        Этот человек мог видеть {seen} {plural(seen, 'пароль', 'пароля', 'паролей')}. Стереть их у него нельзя — их надо сменить: список появится во вкладке
        «Что сменить».
      </Text>
      {!there && (
        <Text tone="muted" size="s">
          Ищем его в остальных сундуках…
        </Text>
      )}
      {mine.length > 0 && (
        <div className={s.elsewhere} data-role="elsewhere">
          <Text>Отозвать и из других сундуков:</Text>
          {mine.map((f) => (
            <Checkbox
              key={f.key}
              name={f.scope}
              label={f.sure ? f.title : `${f.title}: там есть «${f.name}». Похож по имени, проверьте, что это он`}
              checked={take.includes(f.key)}
              onChange={(e) => setTake(e.target.checked ? [...take, f.key] : take.filter((k) => k !== f.key))}
            />
          ))}
        </div>
      )}
      {titles('role') && (
        <Text tone="muted" size="s" data-role="elsewhere-role">
          Есть он и там, где отозвать его может только админ сундука: {titles('role')}.
        </Text>
      )}
      {titles('moving') && (
        <Text tone="muted" size="s" data-role="elsewhere-moving">
          Не был в сети после прошлого отзыва, отозвать можно, когда появится: {titles('moving')}.
        </Text>
      )}
      {there && there.unsure.length > 0 && (
        <Text tone="muted" size="s" data-role="elsewhere-unsure">
          Проверьте сами: {there.unsure.map((t) => `«${t}»`).join(', ')}. Узнать его там нельзя, пока не у всех стоит новая Секретница.
        </Text>
      )}
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          Отмена
        </Button>
        {devices > 1 && (
          <Button onClick={() => onRevoke(false, [])} data-role="revoke-one">
            Только это устройство
          </Button>
        )}
        <Button
          variant="danger"
          disabled={!there}
          data-role="revoke-confirm"
          onClick={() =>
            onRevoke(
              true,
              chosen.map(({ scope, key }) => ({ scope, key }))
            )
          }
        >
          {chosen.length > 0 ? `Отозвать из ${scopes.size} сундуков` : devices > 1 ? `Все устройства: ${devices}` : 'Отозвать'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
