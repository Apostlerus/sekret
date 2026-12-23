import { useState } from 'react'
import { useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { useHoldLock } from '@/shared/lib'
import { Button, Dialog, DialogActions, KeyIcon, Text, useToast } from '@/shared/ui'
import s from './RecoverySheet.module.css'

// Лист восстановления: 24 слова на бумаге. Ядро слов не хранит — показать их второй раз нельзя, можно сделать новый лист
export function RecoverySheet({ vault }: { vault: Vault }) {
  const { refresh, vaults } = useVault()
  const toast = useToast()
  const [words, setWords] = useState<string[] | null>(null)
  const [asking, setAsking] = useState(false)
  const has = !!vault.admin?.sheet

  const create = async () => {
    setAsking(false)
    try {
      setWords((await api.createSheet(vault.scope)).words)
      await refresh()
    } catch (e) {
      toast(String(e))
    }
  }

  return (
    <>
      <Text tone="muted" size="s">
        24 слова на бумаге. Если этот компьютер сломается или забудется пин-код, по ним вы снова станете админом на другом компьютере. Нужно, чтобы в этот
        момент был в сети хотя бы один участник: записи придут от него. Личные записи лист не возвращает.
      </Text>
      <div className={s.row}>
        <Button icon={<KeyIcon />} onClick={() => (has ? setAsking(true) : void create())} data-role="sheet-create">
          {has ? 'Сделать новый лист' : 'Сделать лист'}
        </Button>
        <Text size="s" tone={has ? 'muted' : 'danger'} data-role="sheet-state">
          {has ? 'лист сделан' : 'листа ещё нет'}
        </Text>
      </div>
      {asking && (
        <Dialog title="Сделать новый лист?" onClose={() => setAsking(false)}>
          <Text>Прежний лист перестанет действовать: его можно будет выбросить.</Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              Отмена
            </Button>
            <Button variant="primary" onClick={create} data-role="sheet-replace">
              Сделать новый
            </Button>
          </DialogActions>
        </Dialog>
      )}
      {words && <Sheet words={words} of={vaults.length > 1 ? vault.label : ''} onClose={() => setWords(null)} />}
    </>
  )
}

function Sheet({ words, of, onClose }: { words: string[]; of: string; onClose: () => void }) {
  useHoldLock()
  // Щелчок мимо и Esc лист не закрывают: второй раз эти слова не показать
  return (
    <Dialog title={of ? `Лист восстановления: «${of}»` : 'Лист восстановления Секретницы'} onClose={() => {}} wide>
      <div className={s.sheet} data-role="sheet">
        <Text className={s.printTitle}>
          Лист восстановления Секретницы{of && `, сундук «${of}»`}, {new Date().toLocaleDateString('ru-RU')}
        </Text>
        <ol className={s.words} data-role="sheet-words">
          {words.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ol>
        <Text size="s">
          Как пользоваться: установите Секретницу на новый компьютер и на первом экране выберите «Восстановить по листу»
          {of && ' (если она там уже есть — меню «⋯», «Сундуки и вкладки»)'}. Кто-то из участников должен быть в сети.
        </Text>
      </div>
      <Text size="s" tone="danger">
        Кто прочитает лист, тот сможет стать админом. Храните его там же, где важные бумаги, не фотографируйте и не пересылайте. Слова показываются один раз.
      </Text>
      <DialogActions>
        <Button onClick={() => window.print()} data-role="sheet-print">
          Напечатать
        </Button>
        <Button variant="primary" onClick={onClose} data-role="sheet-done">
          Слова на бумаге, закрыть
        </Button>
      </DialogActions>
    </Dialog>
  )
}
