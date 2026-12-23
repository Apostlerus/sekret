import { useState, type FormEvent } from 'react'
import { InviteField } from '@/entities/invite'
import { isAdmin, roleLabel } from '@/entities/member'
import { useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, IconButton, Input, InviteIcon, LockIcon, PlusIcon, Text, TextArea, TrashIcon, useToast } from '@/shared/ui'
import s from './ManageVaults.module.css'

// «Сундуки» в меню
export function ManageVaultsButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<LockIcon />} data-role="manage-vaults" onClick={() => setOpen(true)}>
        {t('Сундуки')}
      </Button>
      {open && (
        <Dialog title={t('Сундуки')} onClose={() => setOpen(false)} wide>
          <ManageVaults />
        </Dialog>
      )}
    </>
  )
}

// Сундуки этого компьютера: у каждого свои записи и свои люди. Создать, войти в чужой, назвать, убрать
function ManageVaults() {
  const { vaults, refresh } = useVault()
  const toast = useToast()
  const [form, setForm] = useState<'create' | 'join' | 'sheet' | null>(null)
  const [title, setTitle] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<Vault | null>(null)

  const show = (next: 'create' | 'join' | 'sheet') => {
    setCode('')
    setForm(form === next ? null : next)
  }
  const act = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await fn()
      await refresh()
      setForm(null)
      setTitle('')
      setCode('')
      toast(done)
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }
  const submit = (fn: () => void) => (e: FormEvent) => {
    e.preventDefault()
    fn()
  }
  const nameField = (
    <Input name="vaultMyName" placeholder={t('Как вас там увидят; пусто — как сейчас')} value={name} onChange={(e) => setName(e.target.value)} />
  )

  return (
    <section className={s.root} data-role="vaults">
      <Text tone="muted" size="s">
        {t('В каждом сундуке свои записи и свои участники. Кого не пригласили, тот о сундуке не узнает.')}
      </Text>
      {vaults.map((v) => (
        <VaultRow
          key={v.scope + v.label}
          vault={v}
          busy={busy}
          onName={(next) => act(() => api.vaultName(v.scope, next), t('Сундук назван'))}
          onRemove={() => setRemoving(v)}
        />
      ))}
      {form === 'create' && (
        <form className={s.line} onSubmit={submit(() => act(() => api.vaultCreate(title.trim()), t('Сундук создан')))}>
          <Input name="vaultTitle" placeholder={t('Название: «Прод», «Семья»')} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          <Button type="submit" variant="primary" disabled={busy || !title.trim()} data-role="vault-create">
            {t('Создать')}
          </Button>
        </form>
      )}
      {form === 'join' && (
        <form
          className={s.form}
          onSubmit={submit(() => act(() => api.vaultJoin({ invite: code.trim() }, name.trim()), t('Заявка отправлена: ждём, пока вас пустят')))}
        >
          <InviteField name="vaultInvite" placeholder={t('Код приглашения или снимок QR (Ctrl+V)')} value={code} onChange={setCode} autoFocus />
          <div className={s.line}>
            {nameField}
            <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="vault-join">
              {t('Войти')}
            </Button>
          </div>
        </form>
      )}
      {form === 'sheet' && (
        <form className={s.form} onSubmit={submit(() => act(() => api.vaultJoin({ words: code.trim() }, name.trim()), t('Слова приняты: ищем участников')))}>
          <TextArea
            name="vaultWords"
            rows={3}
            spellCheck={false}
            autoComplete="off"
            placeholder={t('24 слова с листа восстановления')}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
          />
          <div className={s.line}>
            {nameField}
            <Button type="submit" variant="primary" disabled={busy || !code.trim()} data-role="vault-recover">
              {t('Вернуть права')}
            </Button>
          </div>
        </form>
      )}
      <div className={s.actions}>
        <Button size="s" icon={<PlusIcon />} onClick={() => show('create')} data-role="vault-create-show">
          {t('Создать сундук')}
        </Button>
        <Button size="s" icon={<InviteIcon />} onClick={() => show('join')} data-role="vault-join-show">
          {t('Войти по приглашению')}
        </Button>
        <Button size="s" variant="ghost" onClick={() => show('sheet')} data-role="vault-sheet-show">
          {t('Восстановить по листу')}
        </Button>
      </div>
      {removing && (
        <Dialog title={t('Убрать сундук «{label}»?', { label: removing.label })} onClose={() => setRemoving(null)}>
          <Text data-role="vault-remove-warning">
            {isAdmin(removing.role)
              ? t(
                  'Вы его админ. Убрать можно, только если кроме вас в нём никого нет; его записи пропадут совсем, со всех ваших компьютеров. Вернуть можно будет только из копии.'
                )
              : t('Он исчезнет со всех ваших компьютеров, у остальных участников останется. Вернуться можно по новому приглашению.')}
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              {t('Отмена')}
            </Button>
            <Button
              variant="danger"
              data-role="vault-remove-confirm"
              onClick={() => {
                const { scope } = removing
                setRemoving(null)
                void act(() => api.vaultRemove(scope), t('Сундук убран'))
              }}
            >
              {t('Убрать')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </section>
  )
}

function VaultRow({ vault, busy, onName, onRemove }: { vault: Vault; busy: boolean; onName: (title: string) => void; onRemove: () => void }) {
  const [title, setTitle] = useState(vault.label)
  const admin = isAdmin(vault.role)
  const next = title.trim()
  return (
    <form
      className={s.row}
      data-vault={vault.scope}
      onSubmit={(e) => {
        e.preventDefault()
        if (next && next !== vault.label) onName(next)
      }}
    >
      {admin ? <Input name="vaultName" value={title} onChange={(e) => setTitle(e.target.value)} /> : <Text truncate>{vault.label}</Text>}
      <Text tone="muted" size="s">
        {vault.role ? roleLabel(vault.role) : t('ждёт приёма')}
      </Text>
      {admin ? (
        <Button type="submit" variant="ghost" disabled={busy || !next || next === vault.label} data-role="vault-rename">
          {t('Переименовать')}
        </Button>
      ) : (
        <span />
      )}
      {vault.scope === 'shared' ? (
        <span />
      ) : (
        <IconButton label={t('Убрать сундук')} size="s" onClick={onRemove} data-role="vault-remove">
          <TrashIcon />
        </IconButton>
      )}
    </form>
  )
}
