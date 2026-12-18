import { useEffect } from 'react'
import { api, type VaultInfo } from '@/shared/api'
import { Button, Card, Heading, Logo, Text } from '@/shared/ui'
import s from './WaitPage.module.css'

// Вход по приглашению: ждём, пока пригласивший нажмёт «Пустить». Окно можно закрыть — ожидание продолжится при запуске
export function WaitPage({ info, onOpen, onRestart }: { info: VaultInfo; onOpen: (info: VaultInfo) => void; onRestart: () => void }) {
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
    onRestart()
  }

  return (
    <div className={s.root} data-role="wait-page">
      <Card className={s.card}>
        <div className={s.head}>
          <Logo size={56} />
          <div>
            <Heading level={1}>Секретница</Heading>
            <Text tone="muted">
              {info.rejected
                ? 'Вход не удался'
                : info.recovering
                  ? 'Ищем участников сундука'
                  : info.own
                    ? 'Подключаемся к вашему компьютеру'
                    : 'Ждём, пока вас пустят'}
            </Text>
          </div>
        </div>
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
      </Card>
    </div>
  )
}
