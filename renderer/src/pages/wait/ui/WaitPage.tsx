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
            <Text tone="muted">{info.rejected ? 'Вход не удался' : 'Ждём, пока вас пустят'}</Text>
          </div>
        </div>
        {info.rejected ? (
          <Text tone="danger" data-role="rejected">
            {info.rejected}
          </Text>
        ) : (
          <Text>
            Попросите пригласившего открыть Секретницу и нажать «Пустить» у «{info.name || 'новое устройство'}». Окно можно закрыть: ожидание продолжится при
            следующем запуске.
          </Text>
        )}
        <Text tone="muted" size="s">
          в сети: {info.peers}
        </Text>
        <Button variant={info.rejected ? 'primary' : 'ghost'} onClick={restart} data-role="restart">
          Ввести другой код
        </Button>
      </Card>
    </div>
  )
}
