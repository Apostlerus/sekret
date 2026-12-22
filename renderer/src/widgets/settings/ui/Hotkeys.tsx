import { useEffect, useState } from 'react'
import { api, type HotkeyStatus } from '@/shared/api'
import { modKey } from '@/shared/lib'
import { Select, Text } from '@/shared/ui'
import s from './Settings.module.css'

const KEYS = [
  { value: 'CmdOrCtrl+Alt+KeyP', label: `${modKey}+Alt+P` },
  { value: 'CmdOrCtrl+Alt+Space', label: `${modKey}+Alt+Пробел` },
  { value: 'CmdOrCtrl+Shift+Space', label: `${modKey}+Shift+Пробел` },
  { value: '', label: 'Выключено' }
]
const LIST = [
  [`${modKey}+F`, 'поиск'],
  ['↑ ↓', 'выбрать запись'],
  ['Enter', 'скопировать пароль'],
  ['Shift+Enter', 'скопировать логин'],
  ['Alt+Enter', 'скопировать код 2FA'],
  [`${modKey}+Enter`, 'открыть сайт'],
  [`${modKey}+N`, 'новая запись'],
  [`${modKey}+L`, 'запереть'],
  ['Esc', 'очистить поиск']
]

// Клавиши: чем открыть окно из любой программы и что работает в самом окне
export function Hotkeys() {
  const [state, setState] = useState<HotkeyStatus>()
  const [error, setError] = useState('')
  useEffect(() => {
    api.hotkeyStatus().then(setState, () => {})
  }, [])
  const change = async (key: string) => {
    setError('')
    try {
      setState(await api.hotkeySet(key))
    } catch (e) {
      setError(String(e))
    }
  }
  const problem = error || state?.error
  return (
    <>
      {state?.can && (
        <div className={s.row}>
          <Text>Открыть Секретницу из любой программы</Text>
          <Select name="hotkey" value={state.key} onChange={(e) => change(e.target.value)} options={KEYS} />
        </div>
      )}
      {problem && (
        <Text tone="danger" size="s" data-role="hotkey-error">
          {problem}
        </Text>
      )}
      <dl className={s.keys} data-role="hotkey-list">
        {LIST.map(([key, what]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>
              <Text size="s">{what}</Text>
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}
