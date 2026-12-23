import { useEffect } from 'react'
import type { Way } from '@/features/open-vault'
import { api, type VaultInfo } from '@/shared/api'
import { t, tr } from '@/shared/i18n'
import { Button, Text } from '@/shared/ui'
import { StartWindow } from '@/widgets/start-window'

interface WaitPageProps {
  info: VaultInfo
  version?: string
  onOpen: (info: VaultInfo) => void
  onRestart: (way: Way) => void
}

// Вход по приглашению: ждём, пока пригласивший нажмёт «Пустить». Окно можно закрыть — ожидание продолжится при запуске
export function WaitPage({ info, version, onOpen, onRestart }: WaitPageProps) {
  useEffect(() => {
    let off: (() => void) | undefined
    let alive = true
    api
      .onCore((e) => {
        // Пустили — откроется сундук; отказали — здесь же появится причина
        if (e.event === 'update' && e.data) onOpen(e.data)
      })
      .then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    return () => {
      alive = false
      off?.()
    }
  }, [onOpen])

  const restart = async () => {
    await api.lock()
    await api.reset()
    onRestart(info.recovering ? 'recover' : 'invite')
  }

  return (
    <StartWindow
      role="wait-page"
      version={version}
      note={
        info.rejected
          ? t('Вход не удался')
          : info.recovering
            ? t('Ищем участников сундука')
            : info.own
              ? t('Подключаемся к вашему компьютеру')
              : t('Ждём, пока вас пустят')
      }
    >
      {info.rejected ? (
        <Text tone="danger" data-role="rejected">
          {tr(info.rejected)}
        </Text>
      ) : info.recovering ? (
        <Text data-role="recovering">
          {t(
            'Слова приняты. Осталось, чтобы кто-нибудь из участников открыл Секретницу: сундук придёт от него, подтверждать ничего не нужно. Если все в сети, а сундук не открывается, проверьте, что лист последний: новый лист отменяет прежний.'
          )}
        </Text>
      ) : info.own ? (
        <Text data-role="own-waiting">
          {info.mine?.waiting
            ? t('Откройте Секретницу на другом своём компьютере и нажмите «Подключить» у «{name}».', { name: info.name || t('новое устройство') })
            : t('Личные записи уже здесь. Осталось получить общий сундук, подтверждать ничего не нужно: оставьте другой компьютер включённым.')}
        </Text>
      ) : (
        <Text>
          {t('Попросите пригласившего открыть Секретницу и нажать «Пустить» у «{name}». Окно можно закрыть: ожидание продолжится при следующем запуске.', {
            name: info.name || t('новое устройство')
          })}
        </Text>
      )}
      {!info.own && (
        <Text tone="muted" size="s">
          {t('в сети: {peers}', { peers: info.peers })}
        </Text>
      )}
      <Button variant={info.rejected ? 'primary' : 'ghost'} onClick={restart} data-role="restart">
        {info.recovering ? t('Начать заново') : t('Ввести другой код')}
      </Button>
    </StartWindow>
  )
}
