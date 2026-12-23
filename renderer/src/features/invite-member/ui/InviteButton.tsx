import { useState } from 'react'
import { canInvite, grantable, roleLabel } from '@/entities/member'
import { InviteQr } from '@/entities/invite'
import { usePickVault } from '@/entities/vault'
import { api, type InviteCode, type Role } from '@/shared/api'
import { dateTime, t } from '@/shared/i18n'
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
        {t('Пригласить')}
      </Button>
      {open && (
        <Dialog title={pick ? t('Пригласить в «{label}»', { label: vault.label }) : t('Пригласить в сундук')} onClose={() => setOpen(false)}>
          {invite === null ? (
            <>
              {pick}
              <div className={s.row}>
                <Text>{t('Роль')}</Text>
                <Select
                  name="inviteRole"
                  value={roles.includes(role) ? role : 'member'}
                  onChange={(e) => setRole(e.target.value as Role)}
                  options={roles.map((r) => ({ value: r, label: roleLabel(r) }))}
                />
              </div>
              <Text tone="muted" size="s">
                {t('Код одноразовый и действует 24 часа. Когда человек введёт его, у вас появится «Пустить?» — ключ сундука он получит только после этого.')}
              </Text>
              <DialogActions>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  {t('Отмена')}
                </Button>
                <Button variant="primary" disabled={busy} onClick={create} data-role="invite-create">
                  {t('Создать код')}
                </Button>
              </DialogActions>
            </>
          ) : (
            <>
              <Text>
                {t(
                  'Код для роли «{role}». Передайте его человеку: при первом запуске Секретницы он выбирает «Есть приглашение» и вводит код, а если она у него уже есть — в меню «⋯», «Сундуки».',
                  { role: roleLabel(invite.role) }
                )}
              </Text>
              <InviteQr code={invite.code} />
              <Text tone="muted" size="s">
                {t(
                  'Человек рядом — пусть наведёт на QR-код камеру своего компьютера: значок камеры в поле для кода. На расстоянии — отправьте код или снимок этого окна.'
                )}
              </Text>
              <Input mono readOnly value={invite.code} name="inviteCode" onFocus={(e) => e.target.select()} />
              <Text tone="muted" size="s">
                {t('Действует до {dateTime}, войти по нему можно один раз.', { dateTime: dateTime(invite.expires) })}
              </Text>
              <DialogActions>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  {t('Закрыть')}
                </Button>
                <Button variant="primary" icon={<CopyIcon />} onClick={() => copy(invite.code, t('Код приглашения'))} data-role="invite-copy">
                  {t('Скопировать')}
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
