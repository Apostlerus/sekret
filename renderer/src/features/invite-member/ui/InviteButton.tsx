import { useState } from 'react'
import { canInvite, grantable, ROLE_LABEL } from '@/entities/member'
import { InviteQr } from '@/entities/invite'
import { usePickVault } from '@/entities/vault'
import { api, type InviteCode, type Role } from '@/shared/api'
import { useCopy } from '@/shared/lib'
import { Button, CopyIcon, Dialog, DialogActions, Input, InviteIcon, Select, Text, useToast } from '@/shared/ui'
import s from './InviteButton.module.css'

// «Пригласить»: роль → одноразовый код на 24 часа. Ключа сундука в коде нет: новичок получит его,
// только когда здесь (или у другого админа и помощника) нажмут «Пустить»
export function InviteButton() {
  const { vault, pick } = usePickVault((v) => canInvite(v.role))
  const copy = useCopy()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState<Role>('member')
  const [invite, setInvite] = useState<InviteCode | null>(null)
  const [busy, setBusy] = useState(false)
  if (!vault) return null
  const roles = grantable(vault.role)

  const create = async () => {
    setBusy(true)
    try {
      setInvite(await api.invite(vault.scope, roles.includes(role) ? role : 'member'))
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        icon={<InviteIcon />}
        onClick={() => {
          setInvite(null)
          setOpen(true)
        }}
        data-role="invite"
      >
        Пригласить
      </Button>
      {open && (
        <Dialog title={pick ? `Пригласить в «${vault.label}»` : 'Пригласить в сундук'} onClose={() => setOpen(false)}>
          {invite === null ? (
            <>
              {pick}
              <div className={s.row}>
                <Text>Роль</Text>
                <Select
                  name="inviteRole"
                  value={roles.includes(role) ? role : 'member'}
                  onChange={(e) => setRole(e.target.value as Role)}
                  options={roles.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
                />
              </div>
              <Text tone="muted" size="s">
                Код одноразовый и действует 24 часа. Когда человек введёт его, у вас появится «Пустить?» — ключ сундука он получит только после этого.
              </Text>
              <DialogActions>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Отмена
                </Button>
                <Button variant="primary" disabled={busy} onClick={create} data-role="invite-create">
                  Создать код
                </Button>
              </DialogActions>
            </>
          ) : (
            <>
              <Text>
                Код для роли «{ROLE_LABEL[invite.role]}». Передайте его человеку: при первом запуске Секретницы он выбирает «Есть приглашение» и вводит код, а
                если она у него уже есть — в меню «⋯», «Сундуки и вкладки».
              </Text>
              <InviteQr code={invite.code} />
              <Text tone="muted" size="s">
                Человек рядом — пусть наведёт на QR-код камеру своего компьютера: значок камеры в поле для кода. На расстоянии — отправьте код или снимок этого
                окна.
              </Text>
              <Input mono readOnly value={invite.code} name="inviteCode" onFocus={(e) => e.target.select()} />
              <Text tone="muted" size="s">
                Действует до {new Date(invite.expires).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}, войти по
                нему можно один раз.
              </Text>
              <DialogActions>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Закрыть
                </Button>
                <Button variant="primary" icon={<CopyIcon />} onClick={() => copy(invite.code, 'Код приглашения')} data-role="invite-copy">
                  Скопировать
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
