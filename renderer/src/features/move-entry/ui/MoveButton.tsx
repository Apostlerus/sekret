import { useState } from 'react'
import { entryName } from '@/entities/entry'
import { canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { Button, Dialog, DialogActions, IconButton, MoveIcon, Select, Text, useToast } from '@/shared/ui'

// «Перенести» запись в другой сундук или в личные
export function MoveButton({ entry }: { entry: Entry }) {
  const { vaults, refresh } = useVault()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState('')
  const personal = { value: 'personal', label: 'Личное' }
  const places = [...vaults.filter((v) => canWrite(v.role)).map((v) => ({ value: v.scope, label: v.label })), personal].filter((p) => p.value !== entry.scope)
  if (places.length === 0) return null
  const to = places.find((p) => p.value === picked) ?? places[0]
  const from = entry.scope === 'personal' ? null : (vaults.find((v) => v.scope === entry.scope)?.label ?? 'Общее')

  const move = async () => {
    setBusy(true)
    try {
      await api.move(entry, to.value)
      setOpen(false)
      await refresh()
      toast(from ? `Перенесли в «${to.label}». Пароль видели в «${from}»: смените его` : `Перенесли в «${to.label}»`)
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <IconButton label="Перенести в другой сундук" size="s" onClick={() => setOpen(true)} data-role="move">
        <MoveIcon />
      </IconButton>
      {open && (
        <Dialog title={'Перенести: ' + entryName(entry)} onClose={() => setOpen(false)}>
          <Select name="moveTo" value={to.value} onChange={(e) => setPicked(e.target.value)} options={places} />
          <Text size="s" data-role="move-note">
            {from
              ? `Участники «${from}» этот пароль уже видели, поэтому после переноса его надо сменить. Прежняя запись останется там в корзине, её можно вернуть.`
              : `Запись увидят все участники «${to.label}». Прежняя останется у вас в корзине.`}{' '}
            История версий не переносится.
          </Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button variant="primary" disabled={busy} onClick={move} data-role="move-confirm">
              Перенести
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
