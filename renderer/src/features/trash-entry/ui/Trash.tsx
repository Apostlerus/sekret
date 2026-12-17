import { useState } from 'react'
import { entryName } from '@/entities/entry'
import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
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
    <IconButton label="В корзину" size="s" data-role="trash" onClick={() => act(() => api.trash(entry), 'В корзине: ' + entryName(entry))}>
      <TrashIcon />
    </IconButton>
  )
}

// «Вернуть» из корзины
export function RestoreButton({ entry }: { entry: Entry }) {
  const act = useAct()
  return (
    <Button size="s" variant="ghost" icon={<RestoreIcon />} data-role="restore" onClick={() => act(() => api.restore(entry), 'Вернул: ' + entryName(entry))}>
      Вернуть
    </Button>
  )
}

// «Навсегда»: только личные записи. Общие удаляет навсегда админ, когда появятся роли
export function PurgeButton({ entry }: { entry: Entry }) {
  const act = useAct()
  const [open, setOpen] = useState(false)
  if (entry.scope !== 'personal') return null
  return (
    <>
      <IconButton label="Удалить навсегда" size="s" data-role="purge" onClick={() => setOpen(true)}>
        <TrashIcon />
      </IconButton>
      {open && (
        <Dialog title={'Удалить навсегда: ' + entryName(entry)} onClose={() => setOpen(false)}>
          <Text>Запись пропадёт из Секретницы, вернуть её будет нельзя.</Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="danger"
              data-role="purge-confirm"
              onClick={() => {
                setOpen(false)
                void act(() => api.purge(entry), 'Удалено навсегда')
              }}
            >
              Удалить навсегда
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
