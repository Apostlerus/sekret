import { useState } from 'react'
import { PasswordField } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Scope } from '@/shared/api'
import { plural, useHoldLock } from '@/shared/lib'
import { Button, Checkbox, Dialog, DialogActions, DownloadIcon, PasswordInput, Text } from '@/shared/ui'
import s from './Transfer.module.css'

const MIN = 12

// «Сохранить копию»: записи в зашифрованный файл под отдельным паролем
export function ExportCopy() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button icon={<DownloadIcon />} onClick={() => setOpen(true)} data-role="export">
        Сохранить копию
      </Button>
      {open && <ExportDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function ExportDialog({ onClose }: { onClose: () => void }) {
  useHoldLock()
  const { entries, vaults } = useVault()
  const places = [{ scope: 'personal', label: 'Личные' }, ...vaults.map((v) => ({ scope: v.scope, label: vaults.length > 1 ? v.label : 'Общие' }))]
  const count = (scope: Scope) => entries.filter((e) => e.scope === scope && !e.trashed).length
  const [take, setTake] = useState<Scope[]>(() => places.map((p) => p.scope).filter((x) => count(x) > 0))
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<{ path: string; count: number } | null>(null)

  const save = async () => {
    if ([...password].length < MIN) return setError(`Пароль копии — не меньше ${MIN} знаков`)
    if (password !== repeat) return setError('Пароли не совпали')
    setBusy(true)
    setError('')
    try {
      const { text, count } = await api.exportCopy(take, password)
      const path = await api.saveCopy(`Секретница ${new Date().toLocaleDateString('sv-SE')}.sekret`, text)
      if (path) setSaved({ path, count })
    } catch (e) {
      setError(String(e))
    } finally {
      setBusy(false)
    }
  }

  if (saved)
    return (
      <Dialog title="Копия сохранена" onClose={onClose}>
        <Text data-role="export-done">В копии {plural(saved.count, 'запись', 'записи', 'записей')}. Файл:</Text>
        <Text mono size="s" className={s.path}>
          {saved.path}
        </Text>
        <Text size="s" tone="muted">
          Перенесите файл с этого компьютера: на флешку или в облако. Новые записи в него сами не попадут, время от времени делайте копию заново.
        </Text>
        <DialogActions>
          <Button variant="primary" onClick={onClose} data-role="export-close">
            Готово
          </Button>
        </DialogActions>
      </Dialog>
    )

  return (
    <Dialog title="Сохранить копию" onClose={onClose}>
      <form
        className={s.column}
        data-role="export-form"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className={s.row}>
          {places.map((p) => (
            <Checkbox
              key={p.scope}
              label={`${p.label}: ${count(p.scope)}`}
              name={p.scope}
              checked={take.includes(p.scope)}
              disabled={!count(p.scope)}
              onChange={(e) => setTake(e.target.checked ? [...take, p.scope] : take.filter((x) => x !== p.scope))}
            />
          ))}
        </div>
        <PasswordField
          name="copyPassword"
          placeholder="Пароль копии, от 12 знаков"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onPick={(p) => {
            setPassword(p)
            setRepeat(p)
          }}
        />
        <PasswordInput name="copyPassword2" placeholder="Ещё раз" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        <Text size="s" tone="danger">
          Пароль копии не восстановить. Запишите его на бумаге: в самой Секретнице он не поможет, если она пропадёт.
        </Text>
        <Text size="s" tone="muted">
          Корзина и прежние версии в копию не входят.
        </Text>
        {error && (
          <Text size="s" tone="danger" data-role="export-error">
            {error}
          </Text>
        )}
        <DialogActions>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button type="submit" variant="primary" disabled={busy || take.length === 0} data-role="export-save">
            {busy ? 'Сохраняем…' : 'Сохранить…'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
