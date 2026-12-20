import { useEffect, useState } from 'react'
import { assignable, canInvite, isAdmin, ROLE_LABEL } from '@/entities/member'
import { usePickVault, useVault } from '@/entities/vault'
import { api, type Member, type Role } from '@/shared/api'
import { Button, Dialog, DialogActions, Input, LetterBadge, Select, Text, UsersIcon, useToast } from '@/shared/ui'
import s from './Members.module.css'

// «Участники»: кто в сундуке и с какой ролью. Админ меняет роли; своё имя меняет каждый
export function MembersButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<UsersIcon />} onClick={() => setOpen(true)} data-role="members">
        Участники
      </Button>
      {open && <MembersDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function MembersDialog({ onClose }: { onClose: () => void }) {
  const { refresh, entries } = useVault()
  const { vault, pick } = usePickVault()
  const scope = vault?.scope ?? 'shared'
  const toast = useToast()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [name, setName] = useState('')
  const [revoking, setRevoking] = useState<Member | null>(null)
  const admin = isAdmin(vault?.role)
  // Отзывают админ и помощник; админа — никто, помощника — только админ, себя — нельзя
  const devicesOf = (m: Member) => (members ?? []).filter((x) => x.person === m.person)
  const iAm = members?.find((m) => m.me)?.person
  // Своё другое устройство отключают в «Настройках», вместе с личными записями
  const own = (m: Member) => !m.me && m.person === iAm
  const mayRevoke = (m: Member) => !own(m) && canInvite(vault?.role) && !m.me && !m.moving && m.role !== 'admin' && (admin || !m.role.startsWith('helper'))
  const seen = entries.filter((e) => e.scope === scope).length

  const load = async () => {
    const list = await api.members(scope)
    setMembers(list)
    setName(list.find((m) => m.me)?.name ?? '')
  }
  useEffect(() => {
    setMembers(null)
    load().catch((e) => toast(String(e)))
  }, [scope])

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      await load()
      await refresh()
      toast(done)
    } catch (e) {
      toast(String(e))
    }
  }

  const revoke = (m: Member, all: boolean) => {
    setRevoking(null)
    void act(async () => {
      const r = await api.revoke(scope, m.key, all)
      if (r.left.length > 0) toast('Без нового ключа остались: ' + r.left.join(', ') + '. Им нужно новое приглашение')
    }, 'Доступ отозван, сундук переехал')
  }

  return (
    <Dialog title={pick ? `Участники: ${vault?.label}` : 'Участники сундука'} onClose={onClose} wide>
      {pick}
      <div className={s.list} data-role="member-list">
        {members?.map((m) => (
          <div key={m.key} className={s.row} data-member={m.key}>
            <LetterBadge text={m.name || '?'} />
            <div className={s.who}>
              <Text truncate>
                {m.name || 'без имени'}
                {m.me ? ' (вы)' : ''}
              </Text>
              <Text tone="muted" size="s">
                {m.moving
                  ? 'переезжает в новую базу: примут, когда появится в сети'
                  : (own(m) ? 'ваш второй компьютер, ' : devicesOf(m)[0] !== m ? 'тот же человек, ' : '') + 'устройство ' + m.key.slice(0, 8)}
              </Text>
            </div>
            {admin && !m.me && m.role !== 'admin' && devicesOf(m)[0] === m ? (
              <Select
                name="memberRole"
                value={m.role}
                onChange={(e) => act(() => api.setRole(scope, m.key, e.target.value as Role), 'Роль изменена')}
                options={assignable(vault?.role).map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              />
            ) : (
              <Text data-role="role">{ROLE_LABEL[m.role]}</Text>
            )}
            {mayRevoke(m) ? (
              <Button variant="danger" onClick={() => setRevoking(m)} data-role="revoke">
                Отозвать доступ
              </Button>
            ) : (
              <span />
            )}
          </div>
        ))}
      </div>
      <Text tone="muted" size="s">
        Помощник и второй помощник — по одному: новый сменяет прежнего. Второй помощник пишет записи, как участник, и может принять права админа, когда молчат и
        админ, и помощник. После отзыва сундук переезжает в новую базу с новым ключом, остальные переезжают сами.
      </Text>
      {revoking && (
        <Dialog title={'Отозвать доступ: ' + (revoking.name || 'устройство ' + revoking.key.slice(0, 8))} onClose={() => setRevoking(null)}>
          <Text data-role="revoke-warning">
            Этот человек мог видеть {seen} {plural(seen, 'пароль', 'пароля', 'паролей')}. Стереть их у него нельзя — их надо сменить: список появится во вкладке
            «Что сменить».{pick && ' Из остальных сундуков его отзывают отдельно.'}
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRevoking(null)}>
              Отмена
            </Button>
            {devicesOf(revoking).length > 1 && (
              <Button onClick={() => revoke(revoking, false)} data-role="revoke-one">
                Только это устройство
              </Button>
            )}
            <Button variant="danger" data-role="revoke-confirm" onClick={() => revoke(revoking, true)}>
              {devicesOf(revoking).length > 1 ? `Все устройства: ${devicesOf(revoking).length}` : 'Отозвать'}
            </Button>
          </DialogActions>
        </Dialog>
      )}
      <form
        className={s.name}
        onSubmit={(e) => {
          e.preventDefault()
          void act(() => api.setName(name), 'Имя сохранено')
        }}
      >
        <Input name="myName" placeholder="Ваше имя и устройство: «Мария, ноутбук»" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" data-role="save-name">
          Сохранить имя
        </Button>
      </form>
    </Dialog>
  )
}

const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10
  const h = n % 100
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many
}
