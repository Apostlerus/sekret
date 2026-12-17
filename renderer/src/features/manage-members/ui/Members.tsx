import { useEffect, useState } from 'react'
import { grantable, isAdmin, ROLE_LABEL } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Member, type Role } from '@/shared/api'
import { Button, Dialog, Input, LetterBadge, Select, Text, UsersIcon, useToast } from '@/shared/ui'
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
  const { info, refresh } = useVault()
  const toast = useToast()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [name, setName] = useState('')
  const admin = isAdmin(info?.role)

  const load = async () => {
    const list = await api.members()
    setMembers(list)
    setName(list.find((m) => m.me)?.name ?? '')
  }
  useEffect(() => {
    load().catch((e) => toast(String(e)))
  }, [])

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

  return (
    <Dialog title="Участники сундука" onClose={onClose} wide>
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
                устройство {m.key.slice(0, 8)}
              </Text>
            </div>
            {admin && !m.me && m.role !== 'admin' ? (
              <Select
                name="memberRole"
                value={m.role}
                onChange={(e) => act(() => api.setRole(m.key, e.target.value as Role), 'Роль изменена')}
                options={grantable(info?.role).map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              />
            ) : (
              <Text data-role="role">{ROLE_LABEL[m.role]}</Text>
            )}
          </div>
        ))}
      </div>
      <Text tone="muted" size="s">
        Помощник один: новый помощник сменяет прежнего. Отзыв доступа появится следующим шагом.
      </Text>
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
