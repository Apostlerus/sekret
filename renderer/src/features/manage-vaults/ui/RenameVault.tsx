import { useState, type FormEvent } from 'react'
import { useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, Input, Text, useToast } from '@/shared/ui'
import s from './ManageVaults.module.css'

// «Переименовать» из меню на вкладке: одно поле. То же самое есть в окне «Сундуки»
export function RenameVaultDialog({ vault, onClose }: { vault: Vault; onClose: () => void }) {
  const { refresh } = useVault()
  const toast = useToast()
  const [title, setTitle] = useState(vault.label)
  const [busy, setBusy] = useState(false)
  const next = title.trim()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || !next || next === vault.label) return
    setBusy(true)
    try {
      await api.vaultName(vault.scope, next)
      onClose()
      await refresh()
      toast(t('Сундук назван'))
    } catch (err) {
      toast(String(err))
      setBusy(false)
    }
  }

  return (
    <Dialog title={t('Переименовать «{label}»', { label: vault.label })} onClose={onClose}>
      <form className={s.form} onSubmit={save}>
        <Input
          name="vaultRename"
          aria-label={t('Название сундука')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={(e) => e.target.select()}
          autoComplete="off"
          autoFocus
        />
        <Text tone="muted" size="s">
          {t('Новое название увидят все участники.')}
        </Text>
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            {t('Отмена')}
          </Button>
          <Button type="submit" variant="primary" disabled={busy || !next || next === vault.label} data-role="vault-rename-confirm">
            {t('Переименовать')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
