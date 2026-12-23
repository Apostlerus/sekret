import { useEffect, useState } from 'react'
import { useVault } from '@/entities/vault'
import { api, type Elsewhere, type Member, type Scope } from '@/shared/api'
import { plural, quoted, t } from '@/shared/i18n'
import { Button, Checkbox, Dialog, DialogActions, Text, useToast } from '@/shared/ui'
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
        toast(t('Поискать в остальных сундуках не вышло: ') + e)
      })
  }, [])

  const found = there?.found ?? []
  const mine = found.filter((f) => f.may === 'yes')
  const chosen = mine.filter((f) => take.includes(f.key))
  const titles = (may: string) => [...new Set(found.filter((f) => f.may === may).map((f) => quoted(f.title)))].join(', ')
  const scopes = new Set([scope, ...chosen.map((f) => f.scope)])
  const seen = entries.filter((e) => scopes.has(e.scope)).length

  return (
    <Dialog title={t('Отозвать доступ: ') + (member.name || t('устройство ') + member.key.slice(0, 8))} onClose={onClose}>
      <Text data-role="revoke-warning">
        {t('Этот человек мог видеть {count}. Стереть их у него нельзя — их надо сменить: список появится во вкладке «Что сменить».', {
          count: plural(seen, 'пароль', 'пароля', 'паролей')
        })}
      </Text>
      {!there && (
        <Text tone="muted" size="s">
          {t('Ищем его в остальных сундуках…')}
        </Text>
      )}
      {mine.length > 0 && (
        <div className={s.elsewhere} data-role="elsewhere">
          <Text>{t('Отозвать и из других сундуков:')}</Text>
          {mine.map((f) => (
            <Checkbox
              key={f.key}
              name={f.scope}
              label={f.sure ? f.title : t('{title}: там есть «{name}». Похож по имени, проверьте, что это он', { title: f.title, name: f.name })}
              checked={take.includes(f.key)}
              onChange={(e) => setTake(e.target.checked ? [...take, f.key] : take.filter((k) => k !== f.key))}
            />
          ))}
        </div>
      )}
      {titles('role') && (
        <Text tone="muted" size="s" data-role="elsewhere-role">
          {t('Есть он и там, где отозвать его может только админ сундука: {vaults}.', { vaults: titles('role') })}
        </Text>
      )}
      {there && there.unsure.length > 0 && (
        <Text tone="muted" size="s" data-role="elsewhere-unsure">
          {t('Проверьте сами: {unsure}. Узнать его там нельзя, пока не у всех стоит новая Секретница.', {
            unsure: there.unsure.map((t) => quoted(t)).join(', ')
          })}
        </Text>
      )}
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Отмена')}
        </Button>
        {devices > 1 && (
          <Button onClick={() => onRevoke(false, [])} data-role="revoke-one">
            {t('Только это устройство')}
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
          {chosen.length > 0
            ? t('Отозвать из {count}', { count: plural(scopes.size, 'сундука', 'сундуков', 'сундуков') })
            : devices > 1
              ? t('Все устройства: {devices}', { devices })
              : t('Отозвать')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
