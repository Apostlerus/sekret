import { useEffect, useState } from 'react'
import { assignable, canInvite, isAdmin, roleLabel } from '@/entities/member'
import { usePickVault, useVault } from '@/entities/vault'
import { api, type Member, type Role, type Scope } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, Input, Select, Text, UsersIcon, useToast } from '@/shared/ui'
import s from './Members.module.css'
import { RevokeDialog } from './RevokeDialog'

// «Участники»: кто в сундуке и с какой ролью. Админ меняет роли; своё имя меняет каждый
export function MembersButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<UsersIcon />} onClick={() => setOpen(true)} data-role="members">
        {t('Участники')}
      </Button>
      {open && <MembersDialog onClose={() => setOpen(false)} />}
    </>
  )
}

// only — позвали с вкладки этого сундука
export function MembersDialog({ only, onClose }: { only?: Scope; onClose: () => void }) {
  const { refresh } = useVault()
  const { vault, pick, several } = usePickVault(undefined, only)
  const scope = only ?? vault?.scope ?? 'shared'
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
  const mayRevoke = (m: Member) => !own(m) && canInvite(vault?.role) && !m.me && m.role !== 'admin' && (admin || !m.role.startsWith('helper'))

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

  const revoke = (m: Member, all: boolean, also: { scope: Scope; key: string }[]) => {
    setRevoking(null)
    void act(
      async () => {
        const r = await api.revoke(scope, m.key, all, also)
        if (r.left.length > 0) toast(t('Без нового ключа остались: ') + r.left.join(', ') + t('. Им нужно новое приглашение'))
        if (r.failed.length > 0) toast(t('Не вышло отозвать из: ') + r.failed.join(', ') + t('. Попробуйте там ещё раз'))
      },
      also.length > 0 ? t('Доступ отозван, сундуки переехали') : t('Доступ отозван, сундук переехал')
    )
  }

  return (
    <Dialog title={several || only ? t('Участники: {label}', { label: vault?.label }) : t('Участники сундука')} onClose={onClose} wide>
      {pick}
      <div className={s.list} data-role="member-list">
        {members?.map((m) => (
          <div key={m.key} className={s.row} data-member={m.key}>
            <div className={s.who}>
              <Text truncate>
                {m.name || t('без имени')}
                {m.me ? t(' (вы)') : ''}
              </Text>
              <Text tone="muted" size="s">
                {m.moving
                  ? t('переезжает в новую базу: примут, когда появится в сети')
                  : (own(m) ? t('ваш второй компьютер, ') : devicesOf(m)[0] !== m ? t('тот же человек, ') : '') + t('устройство ') + m.key.slice(0, 8)}
              </Text>
            </div>
            {admin && !m.me && m.role !== 'admin' && devicesOf(m)[0] === m ? (
              <Select
                name="memberRole"
                value={m.role}
                onChange={(e) => act(() => api.setRole(scope, m.key, e.target.value as Role), t('Роль изменена'))}
                options={assignable(vault?.role).map((r) => ({ value: r, label: roleLabel(r) }))}
              />
            ) : (
              <Text data-role="role">{roleLabel(m.role)}</Text>
            )}
            {mayRevoke(m) ? (
              <Button variant="risky" onClick={() => setRevoking(m)} data-role="revoke">
                {t('Отозвать доступ')}
              </Button>
            ) : (
              <span />
            )}
          </div>
        ))}
      </div>
      <Text tone="muted" size="s">
        {t(
          'Помощник и второй помощник — по одному: новый сменяет прежнего. Второй помощник пишет записи, как участник, и может принять права админа, когда молчат и админ, и помощник. После отзыва сундук переезжает в новую базу с новым ключом, остальные переезжают сами.'
        )}
      </Text>
      {revoking && (
        <RevokeDialog
          scope={scope}
          member={revoking}
          devices={devicesOf(revoking).length}
          many={several}
          onClose={() => setRevoking(null)}
          onRevoke={(all, also) => revoke(revoking, all, also)}
        />
      )}
      <form
        className={s.name}
        onSubmit={(e) => {
          e.preventDefault()
          void act(() => api.setName(name), t('Имя сохранено'))
        }}
      >
        <Input name="myName" placeholder={t('Ваше имя и устройство: «Мария, ноутбук»')} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" data-role="save-name">
          {t('Сохранить имя')}
        </Button>
      </form>
    </Dialog>
  )
}
