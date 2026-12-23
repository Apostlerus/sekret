import { useState } from 'react'
import { useVault, type Vault } from '@/entities/vault'
import { api } from '@/shared/api'
import { locale, t } from '@/shared/i18n'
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
        {t(
          '24 слова на бумаге. Если этот компьютер сломается или забудется пин-код, по ним вы снова станете админом на другом компьютере. Нужно, чтобы в этот момент был в сети хотя бы один участник: записи придут от него. Личные записи лист не возвращает.'
        )}
      </Text>
      <div className={s.row}>
        <Button icon={<KeyIcon />} onClick={() => (has ? setAsking(true) : void create())} data-role="sheet-create">
          {has ? t('Сделать новый лист') : t('Сделать лист')}
        </Button>
        <Text size="s" tone={has ? 'muted' : 'danger'} data-role="sheet-state">
          {has ? t('лист сделан') : t('листа ещё нет')}
        </Text>
      </div>
      {asking && (
        <Dialog title={t('Сделать новый лист?')} onClose={() => setAsking(false)}>
          <Text>{t('Прежний лист перестанет действовать: его можно будет выбросить.')}</Text>
          <DialogActions>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              {t('Отмена')}
            </Button>
            <Button variant="primary" onClick={create} data-role="sheet-replace">
              {t('Сделать новый')}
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
    <Dialog title={of ? t('Лист восстановления: «{of}»', { of }) : t('Лист восстановления Секретницы')} onClose={() => {}} wide>
      <div className={s.sheet} data-role="sheet">
        <Text className={s.printTitle}>
          {t('Лист восстановления Секретницы{of}, {date}', { of: of && t(', сундук «{of}»', { of }), date: new Date().toLocaleDateString(locale()) })}
        </Text>
        <ol className={s.words} data-role="sheet-words">
          {words.map((w, i) => (
            <li key={i}>{w}</li>
          ))}
        </ol>
        <Text size="s">
          {t(
            'Как пользоваться: установите Секретницу на новый компьютер и на первом экране выберите «Восстановить по листу»{of}. Кто-то из участников должен быть в сети.',
            { of: of && t(' (если она там уже есть — меню «⋯», «Сундуки»)') }
          )}
        </Text>
      </div>
      <Text size="s" tone="danger">
        {t(
          'Кто прочитает лист, тот сможет стать админом. Храните его там же, где важные бумаги, не фотографируйте и не пересылайте. Слова показываются один раз.'
        )}
      </Text>
      <DialogActions>
        <Button onClick={() => window.print()} data-role="sheet-print">
          {t('Напечатать')}
        </Button>
        <Button variant="primary" onClick={onClose} data-role="sheet-done">
          {t('Слова на бумаге, закрыть')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
