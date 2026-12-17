import { useCallback, useEffect, useState } from 'react'
import { UpdateBanner } from '@/features/apply-update'
import { SetupPage } from '@/pages/setup'
import { VaultPage } from '@/pages/vault'
import { api, type UpdateStatus, type VaultInfo } from '@/shared/api'
import { Text, ToastProvider } from '@/shared/ui'

type Screen = { kind: 'loading' } | { kind: 'setup' } | { kind: 'vault'; info: VaultInfo } | { kind: 'error'; message: string }

// Корень окна: плашка обновления над всеми экранами, дальше — вход или сундук
export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'loading' })
  const [version, setVersion] = useState<string>()

  useEffect(() => {
    ;(async () => {
      try {
        // Сундук уже есть на устройстве — открываем сразу, без экрана входа
        if (await api.exists()) setScreen({ kind: 'vault', info: await api.open() })
        else setScreen({ kind: 'setup' })
      } catch (e) {
        setScreen({ kind: 'error', message: String(e) })
      }
    })()
  }, [])

  const onStatus = useCallback((u: UpdateStatus) => setVersion(u.current), [])

  return (
    <ToastProvider>
      <UpdateBanner onStatus={onStatus} />
      {screen.kind === 'setup' && <SetupPage onOpen={(info) => setScreen({ kind: 'vault', info })} />}
      {screen.kind === 'vault' && <VaultPage info={screen.info} version={version} />}
      {screen.kind === 'error' && (
        <Text tone="danger" style={{ display: 'block', padding: 24 }}>
          Ядро не открылось: {screen.message}
        </Text>
      )}
    </ToastProvider>
  )
}
