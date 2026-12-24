import { useState } from 'react'
import { entryName } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, IconButton, RestoreIcon, Text, TrashIcon, useToast, type ToastAction } from '@/shared/ui'

// Действие над записью и обновление списка; ошибку ядра — в сообщение внизу окна
function useAct() {
  const { refresh } = useVault()
  const toast = useToast()
  return async (act: () => Promise<unknown>, done: string, action?: ToastAction) => {
    try {
      await act()
      await refresh()
      toast(done, action)
    } catch (err) {
      toast(String(err))
    }
  }
}

// «Вернуть» из корзины
export function useRestore() {
  const act = useAct()
  return (entry: Entry) => void act(() => api.restore(entry), t('Вернул: ') + entryName(entry))
}

// «Удалить»: в корзину. Общая запись пропадает у всех сразу, поэтому сначала вопрос. Передумали — «Вернуть» в сообщении внизу
export function TrashDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { vaults } = useVault()
  const act = useAct()
  const restore = useRestore()
  const label = vaults.find((v) => v.scope === entry.scope)?.label ?? t('Общее')
  return (
    <Dialog title={t('Удалить {name}?', { name: entryName(entry) })} onClose={onClose}>
      <Text data-role="trash-note">
        {entry.scope === 'personal'
          ? t('Запись уйдёт в корзину. Вернуть её можно оттуда: меню «⋯» → «Корзина».')
          : t('Запись пропадёт у всех участников «{label}» и уйдёт в корзину. Вернуть её можно оттуда: меню «⋯» → «Корзина».', { label })}
      </Text>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Отмена')}
        </Button>
        <Button
          variant="danger"
          data-role="trash-confirm"
          onClick={() => {
            onClose()
            void act(() => api.trash(entry), t('В корзине: ') + entryName(entry), { label: t('Вернуть'), run: () => restore(entry) })
          }}
        >
          {t('Удалить')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function TrashButton({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton label={t('Удалить')} size="s" data-role="trash" onClick={() => setOpen(true)}>
        <TrashIcon />
      </IconButton>
      {open && <TrashDialog entry={entry} onClose={() => setOpen(false)} />}
    </>
  )
}

export function RestoreButton({ entry }: { entry: Entry }) {
  const restore = useRestore()
  return (
    <Button size="s" variant="ghost" icon={<RestoreIcon />} data-role="restore" onClick={() => restore(entry)}>
      {t('Вернуть')}
    </Button>
  )
}

// «Навсегда»: личные — сам человек, общие — админ (кнопку показывает доска, проверяет ядро)
export function PurgeDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const act = useAct()
  return (
    <Dialog title={t('Удалить навсегда: ') + entryName(entry)} onClose={onClose}>
      <Text>{t('Запись пропадёт из Секретницы, вернуть её будет нельзя.')}</Text>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          {t('Отмена')}
        </Button>
        <Button
          variant="danger"
          data-role="purge-confirm"
          onClick={() => {
            onClose()
            void act(() => api.purge(entry), t('Удалено навсегда'))
          }}
        >
          {t('Удалить навсегда')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function PurgeButton({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton label={t('Удалить навсегда')} size="s" data-role="purge" onClick={() => setOpen(true)}>
        <TrashIcon />
      </IconButton>
      {open && <PurgeDialog entry={entry} onClose={() => setOpen(false)} />}
    </>
  )
}
