import { useEffect } from 'react'
import type { Way } from '@/features/open-vault'
import { api, type VaultInfo } from '@/shared/api'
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
        info.rejected ? 'Вход не удался' : info.recovering ? 'Ищем участников сундука' : info.own ? 'Подключаемся к вашему компьютеру' : 'Ждём, пока вас пустят'
      }
    >
      {info.rejected ? (
        <Text tone="danger" data-role="rejected">
          {info.rejected}
        </Text>
      ) : info.recovering ? (
        <Text data-role="recovering">
          Слова приняты. Осталось, чтобы кто-нибудь из участников открыл Секретницу: сундук придёт от него, подтверждать ничего не нужно. Если все в сети, а
          сундук не открывается, проверьте, что лист последний: новый лист отменяет прежний.
        </Text>
      ) : info.own ? (
        <Text data-role="own-waiting">
          {info.mine?.waiting
            ? `Откройте Секретницу на другом своём компьютере и нажмите «Подключить» у «${info.name || 'новое устройство'}».`
            : 'Личные записи уже здесь. Осталось получить общий сундук, подтверждать ничего не нужно: оставьте другой компьютер включённым.'}
        </Text>
      ) : (
        <Text>
          Попросите пригласившего открыть Секретницу и нажать «Пустить» у «{info.name || 'новое устройство'}». Окно можно закрыть: ожидание продолжится при
          следующем запуске.
        </Text>
      )}
      {!info.own && (
        <Text tone="muted" size="s">
          в сети: {info.peers}
        </Text>
      )}
      <Button variant={info.rejected ? 'primary' : 'ghost'} onClick={restart} data-role="restart">
        {info.recovering ? 'Начать заново' : 'Ввести другой код'}
      </Button>
    </StartWindow>
  )
}
