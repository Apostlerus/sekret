import { useCallback, useEffect, useState } from 'react'
import { UpdateBanner } from '@/features/apply-update'
import type { Way } from '@/features/open-vault'
import { LoadingPage } from '@/pages/loading'
import { LockPage } from '@/pages/lock'
import { SetupPage } from '@/pages/setup'
import { VaultPage } from '@/pages/vault'
import { WaitPage } from '@/pages/wait'
import { api, type UpdateStatus, type VaultInfo } from '@/shared/api'
import { guessLang, t, useLang } from '@/shared/i18n'
import { useCalled, useIdle, useNoBrowserMenu } from '@/shared/lib'
import { Text, ToastProvider } from '@/shared/ui'

type Screen =
  | { kind: 'loading' }
  | { kind: 'setup'; way?: Way }
  | { kind: 'set-pin' }
  | { kind: 'locked'; wait: number }
  | { kind: 'waiting'; info: VaultInfo }
  | { kind: 'vault'; info: VaultInfo }
  | { kind: 'error'; message: string }

// В прошлый раз здесь был сундук с пин-кодом: показываем поле сразу. Пока человек набирает пин-код, ядро догружается,
// а если сундука уже нет, экран сменится, когда оно ответит
const PIN_KEY = 'sekret.pin-set'
const firstScreen = (): Screen => (localStorage.getItem(PIN_KEY) ? { kind: 'locked', wait: 0 } : { kind: 'loading' })

// Корень окна: плашка обновления над всеми экранами, дальше — первый запуск, пин-код или сундук
export function App() {
  const [screen, setScreen] = useState<Screen>(firstScreen)
  const [version, setVersion] = useState<string>()
  // Весь текст окна зависит от языка: сменили — перерисовать отсюда. Программе он нужен для заголовка и меню значка
  const lang = useLang()
  const ready = screen.kind !== 'loading'
  useEffect(() => {
    if (ready) void api.setLang(lang).catch(() => {})
  }, [ready, lang])
  // Здесь, а не в сундуке: клавишами зовут и запертое окно
  useCalled()
  useNoBrowserMenu()

  const start = useCallback(async (way?: Way) => {
    try {
      const st = await api.status()
      guessLang(st.exists)
      if (st.exists && st.pin) localStorage.setItem(PIN_KEY, '1')
      else localStorage.removeItem(PIN_KEY)
      if (!st.exists) setScreen({ kind: 'setup', way })
      else if (!st.pin) setScreen({ kind: 'set-pin' })
      else setScreen({ kind: 'locked', wait: st.wait })
    } catch (e) {
      setScreen({ kind: 'error', message: String(e) })
    }
  }, [])

  useEffect(() => {
    void start()
  }, [start])

  // По приглашению сундук открывается не сразу: сначала ждём «Пустить»
  const open = useCallback((info: VaultInfo) => setScreen(info.waiting && !info.again ? { kind: 'waiting', info } : { kind: 'vault', info }), [])
  const lock = useCallback(async () => {
    try {
      await api.lock()
    } finally {
      setScreen({ kind: 'locked', wait: 0 })
    }
  }, [])
  const onStatus = useCallback((u: UpdateStatus) => setVersion(u.current), [])

  return (
    <ToastProvider>
      <UpdateBanner onStatus={onStatus} />
      {screen.kind === 'loading' && <LoadingPage version={version} />}
      {screen.kind === 'setup' && <SetupPage first={screen.way} version={version} onOpen={open} />}
      {screen.kind === 'set-pin' && <LockPage mode="set" version={version} onOpen={open} onReset={start} />}
      {screen.kind === 'locked' && <LockPage mode="unlock" wait={screen.wait} version={version} onOpen={open} onReset={start} />}
      {screen.kind === 'waiting' && <WaitPage info={screen.info} version={version} onOpen={open} onRestart={start} />}
      {screen.kind === 'vault' && <OpenVault info={screen.info} version={version} onLock={lock} />}
      {screen.kind === 'error' && (
        <Text tone="danger" style={{ display: 'block', padding: 24 }}>
          {t('Ядро не открылось: {message}', { message: screen.message })}
        </Text>
      )}
    </ToastProvider>
  )
}

// Открытый сундук закрывается после простоя (минуты — в «Настройках») и когда окно убирают в трей
function OpenVault({ info, version, onLock }: { info: VaultInfo; version?: string; onLock: () => void }) {
  useIdle(onLock)
  // Крестик убирает окно в трей: запираем сразу, как при закрытии
  useEffect(() => {
    let alive = true
    let off = () => {}
    api.onTrayHidden(onLock).then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    return () => {
      alive = false
      off()
    }
  }, [onLock])
  return <VaultPage info={info} version={version} onLock={onLock} />
}
