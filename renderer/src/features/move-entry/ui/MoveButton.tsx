import { useState } from 'react'
import { entryName } from '@/entities/entry'
import { canWrite } from '@/entities/member'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, IconButton, MoveIcon, Select, Text, useToast } from '@/shared/ui'

// «Перенести» запись в другой сундук или в личные
export function MoveButton({ entry }: { entry: Entry }) {
  const { vaults, refresh } = useVault()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState('')
  const personal = { value: 'personal', label: t('Личное') }
  const places = [...vaults.filter((v) => canWrite(v.role)).map((v) => ({ value: v.scope, label: v.label })), personal].filter((p) => p.value !== entry.scope)
  if (places.length === 0) return null
  const to = places.find((p) => p.value === picked) ?? places[0]
  const from = entry.scope === 'personal' ? null : (vaults.find((v) => v.scope === entry.scope)?.label ?? t('Общее'))

  const move = async () => {
    setBusy(true)
    try {
      await api.move(entry, to.value)
      setOpen(false)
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
    <>
      <IconButton label={t('Перенести в другой сундук')} size="s" onClick={() => setOpen(true)} data-role="move">
        <MoveIcon />
      </IconButton>
      {open && (
        <Dialog title={t('Перенести: ') + entryName(entry)} onClose={() => setOpen(false)}>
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
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('Отмена')}
            </Button>
            <Button variant="primary" disabled={busy} onClick={move} data-role="move-confirm">
              {t('Перенести')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
