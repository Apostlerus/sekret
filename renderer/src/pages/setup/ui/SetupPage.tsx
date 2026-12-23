import { useState } from 'react'
import { OpenVault, type Way } from '@/features/open-vault'
import type { VaultInfo } from '@/shared/api'
import { currentLang, LANGS, msg, t, setLang } from '@/shared/i18n'
import { Button } from '@/shared/ui'
import { SettingsButton } from '@/widgets/settings'
import { StartWindow } from '@/widgets/start-window'

const NOTE: Record<Way, string> = { invite: msg('Вход по приглашению'), create: msg('Новый сундук'), recover: msg('Восстановление по листу') }

// Язык угадали по системе: кто читает на другом, меняет его здесь, не заходя в «Настройки»
function OtherLang() {
  const other = LANGS.find((l) => l.id !== currentLang())!
  return (
    <Button size="s" variant="ghost" onClick={() => setLang(other.id)} data-role="other-lang">
      {other.title}
    </Button>
  )
}

// Первый запуск: сундука на устройстве ещё нет. first — ответ уже известен: вернулись с ожидания, чтобы ввести другой код
export function SetupPage({ first = null, version, onOpen }: { first?: Way | null; version?: string; onOpen: (info: VaultInfo) => void }) {
  const [way, setWay] = useState<Way | null>(first)
  return (
    <StartWindow note={way ? t(NOTE[way]) : t('Пароли команды без сервера')} side={<SettingsButton />} version={version} foot={!way && <OtherLang />}>
      <OpenVault way={way} onWay={setWay} onOpen={onOpen} />
    </StartWindow>
  )
}
