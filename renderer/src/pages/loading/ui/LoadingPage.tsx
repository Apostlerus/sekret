import { t } from '@/shared/i18n'
import { Spinner, Text } from '@/shared/ui'
import { StartWindow } from '@/widgets/start-window'
import s from './LoadingPage.module.css'

// Ядро ещё загружается, и неизвестно, есть ли здесь сундук. Обычно это доли секунды, поэтому строка проявляется не сразу
export function LoadingPage({ version }: { version?: string }) {
  return (
    <StartWindow role="loading-page" note={t('Пароли команды без сервера')} version={version}>
      <Text tone="muted" className={s.row} role="status">
        <Spinner />
        {t('Открываем…')}
      </Text>
    </StartWindow>
  )
}
