import { useState } from 'react'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { Button, Dialog, DialogActions, KeyIcon, PasswordInput, Text, useToast } from '@/shared/ui'

// «Сменить»: новый пароль в записи, прежний остаётся в истории
export function ChangePassword({ entry }: { entry: Entry }) {
  const { refresh } = useVault()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')

  const close = () => {
    setOpen(false)
    setPassword('')
  }

  return (
    <>
      <Button size="s" variant="ghost" icon={<KeyIcon />} onClick={() => setOpen(true)} data-role="change">
        Сменить
      </Button>
      {open && (
        <Dialog title={'Новый пароль: ' + entry.title} onClose={close}>
          <Text tone="muted" size="s">
            Прежний пароль останется в истории записи.
          </Text>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await api.put({ id: entry.id, scope: entry.scope, title: entry.title, site: entry.site, login: entry.login, password })
                close()
                await refresh()
              } catch (err) {
                toast(String(err))
              }
            }}
          >
            <PasswordInput autoFocus name="newPassword" placeholder="Новый пароль" value={password} onChange={(e) => setPassword(e.target.value)} />
            <DialogActions>
              <Button variant="ghost" onClick={close}>
                Отмена
              </Button>
              <Button type="submit" variant="primary" disabled={!password} data-role="save">
                Сохранить
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  )
}
