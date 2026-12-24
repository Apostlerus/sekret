import { useState } from 'react'
import { entryName } from '@/entities/entry'
import { canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, IconButton, MoveIcon, Select, Text, useToast } from '@/shared/ui'

// Куда можно перенести запись: сундуки, где вы пишете, и личные, кроме её нынешнего места
export function usePlaces(entry: Entry) {
  const { vaults } = useVault()
  const personal = { value: 'personal', label: t('Личное') }
  return [...vaults.filter((v) => canWrite(v.role)).map((v) => ({ value: v.scope, label: v.label })), personal].filter((p) => p.value !== entry.scope)
}

// «Перенести» запись в другой сундук или в личные
export function MoveButton({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState(false)
  if (usePlaces(entry).length === 0) return null
  return (
    <>
      <IconButton label={t('Перенести в другой сундук')} size="s" onClick={() => setOpen(true)} data-role="move">
        <MoveIcon />
      </IconButton>
      {open && <MoveDialog entry={entry} onClose={() => setOpen(false)} />}
    </>
  )
}

export function MoveDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { vaults, refresh } = useVault()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState('')
  const places = usePlaces(entry)
  if (places.length === 0) return null
  const to = places.find((p) => p.value === picked) ?? places[0]
  const from = entry.scope === 'personal' ? null : (vaults.find((v) => v.scope === entry.scope)?.label ?? t('Общее'))

  const move = async () => {
    setBusy(true)
    try {
      await api.move(entry, to.value)
      onClose()
      await refresh()
      toast(
        from ? t('Перенесли в «{label}». Пароль видели в «{from}»: смените его', { label: to.label, from }) : t('Перенесли в «{label}»', { label: to.label })
      )
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={t('Перенести: ') + entryName(entry)} onClose={onClose}>
      <Select name="moveTo" value={to.value} onChange={(e) => setPicked(e.target.value)} options={places} />
      <Text size="s" data-role="move-note">
        {t('{text} История версий не переносится.', {
          text: from
            ? t(
                'Участники «{from}» этот пароль уже видели, поэтому после переноса его надо сменить. Прежняя запись останется там в корзине, её можно вернуть.',
                { from }
              )
            : t('Запись увидят все участники «{label}». Прежняя останется у вас в корзине.', { label: to.label })
        })}
      </Text>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Отмена')}
        </Button>
        <Button variant="primary" disabled={busy} onClick={move} data-role="move-confirm">
          {t('Перенести')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
