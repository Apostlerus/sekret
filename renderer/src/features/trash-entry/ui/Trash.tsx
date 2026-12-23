import { useState } from 'react'
import { entryName } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Button, Dialog, DialogActions, IconButton, RestoreIcon, Text, TrashIcon, useToast } from '@/shared/ui'

// Действие над записью и обновление списка; ошибку ядра — в сообщение внизу окна
function useAct() {
  const { refresh } = useVault()
  const toast = useToast()
  return async (act: () => Promise<unknown>, done: string) => {
    try {
      await act()
      await refresh()
      toast(done)
    } catch (err) {
      toast(String(err))
    }
  }
}

// «Удалить»: в корзину, без вопросов — вернуть может любой
export function TrashButton({ entry }: { entry: Entry }) {
  const act = useAct()
  return (
    <IconButton label={t('В корзину')} size="s" data-role="trash" onClick={() => act(() => api.trash(entry), t('В корзине: ') + entryName(entry))}>
      <TrashIcon />
    </IconButton>
  )
}

// «Вернуть» из корзины
export function RestoreButton({ entry }: { entry: Entry }) {
  const act = useAct()
  return (
    <Button size="s" variant="ghost" icon={<RestoreIcon />} data-role="restore" onClick={() => act(() => api.restore(entry), t('Вернул: ') + entryName(entry))}>
      {t('Вернуть')}
    </Button>
  )
}

// «Навсегда»: личные — сам человек, общие — админ (кнопку показывает доска, проверяет ядро)
export function PurgeButton({ entry }: { entry: Entry }) {
  const act = useAct()
  const [open, setOpen] = useState(false)
  return (
    <>
      <IconButton label={t('Удалить навсегда')} size="s" data-role="purge" onClick={() => setOpen(true)}>
        <TrashIcon />
      </IconButton>
      {open && (
        <Dialog title={t('Удалить навсегда: ') + entryName(entry)} onClose={() => setOpen(false)}>
          <Text>{t('Запись пропадёт из Секретницы, вернуть её будет нельзя.')}</Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('Отмена')}
            </Button>
            <Button
              variant="danger"
              data-role="purge-confirm"
              onClick={() => {
                setOpen(false)
                void act(() => api.purge(entry), t('Удалено навсегда'))
              }}
            >
              {t('Удалить навсегда')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
