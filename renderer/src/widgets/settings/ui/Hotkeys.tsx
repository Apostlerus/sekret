import { useEffect, useState } from 'react'
import { api, type HotkeyStatus } from '@/shared/api'
import { msg, t } from '@/shared/i18n'
import { leaveAfterCopy, modKey, setLeaveAfterCopy, shortcutLabel, shortcutOf } from '@/shared/lib'
import { Checkbox, Input, Select, Text } from '@/shared/ui'
import s from './Settings.module.css'

// Нажимают одной левой рукой: правая остаётся на мыши
const LEFT = 'CmdOrCtrl+Alt+KeyX'
const KEYS = ['CmdOrCtrl+Alt+KeyP', LEFT, 'CmdOrCtrl+Shift+Space', 'CmdOrCtrl+Alt+Space']
const OWN = 'own'
const LIST = [
  [`${modKey}+F`, msg('поиск')],
  ['↑ ↓', msg('выбрать запись')],
  ['Enter', msg('скопировать пароль')],
  ['Shift+Enter', msg('скопировать логин')],
  ['Alt+Enter', msg('скопировать код 2FA')],
  [`${modKey}+Enter`, msg('открыть сайт')],
  ['Delete', msg('удалить запись')],
  [`${modKey}+N`, msg('новая запись')],
  [`${modKey}+L`, msg('запереть')],
  ['Esc', msg('очистить поиск')]
]

// Клавиши: чем открыть окно из любой программы и что работает в самом окне
export function Hotkeys() {
  const [state, setState] = useState<HotkeyStatus>()
  const [error, setError] = useState('')
  const [own, setOwn] = useState(false)
  useEffect(() => {
    api.hotkeyStatus().then(setState, () => {})
  }, [])
  const change = async (key: string) => {
    setOwn(key === OWN)
    setError('')
    if (key === OWN) return
    try {
      setState(await api.hotkeySet(key))
    } catch (e) {
      setError(String(e))
    }
  }
  const problem = error || (!own && state?.error)
  const keys = state?.key && !KEYS.includes(state.key) ? [...KEYS, state.key] : KEYS
  return (
    <>
      {state?.can && (
        <div className={s.row}>
          <Text>{t('Открыть из любой программы')}</Text>
          <Select
            name="hotkey"
            value={own ? OWN : state.key}
            onChange={(e) => change(e.target.value)}
            options={[
              ...keys.map((k) => ({ value: k, label: shortcutLabel(k) + (k === LEFT ? t(' (левой рукой)') : '') })),
              { value: OWN, label: t('Свои…') },
              { value: '', label: t('Выключено') }
            ]}
          />
          {own && (
            <OwnShortcut
              onPick={change}
              onError={setError}
              onCancel={() => {
                setOwn(false)
                setError('')
              }}
            />
          )}
        </div>
      )}
      {problem && (
        <Text tone="danger" size="s" data-role="hotkey-error">
          {problem}
        </Text>
      )}
      {state?.can && state.key && !own && <LeaveAfterCopy />}
      <dl className={s.keys} data-role="hotkey-list">
        {LIST.map(([key, what]) => (
          <div key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd>
              <Text size="s">{t(what)}</Text>
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}

// Свои клавиши: нажимают их прямо здесь. Esc — оставить прежние
function OwnShortcut({ onPick, onError, onCancel }: { onPick: (key: string) => void; onError: (text: string) => void; onCancel: () => void }) {
  return (
    <Input
      autoFocus
      readOnly
      name="hotkey-own"
      placeholder={t('Нажмите клавиши')}
      onKeyDown={(e) => {
        if (e.key === 'Tab') return
        e.preventDefault()
        e.stopPropagation()
        if (e.key === 'Escape') return onCancel()
        const pressed = shortcutOf(e.nativeEvent)
        if (!pressed) return
        if ('error' in pressed) onError(pressed.error)
        else onPick(pressed.key)
      }}
    />
  )
}

function LeaveAfterCopy() {
  const [on, setOn] = useState(leaveAfterCopy)
  return (
    <div>
      <Checkbox
        name="leave"
        checked={on}
        onChange={(e) => {
          setLeaveAfterCopy(e.target.checked)
          setOn(e.target.checked)
        }}
        label={t('Скопировали — сразу убрать окно')}
      />
      <Text tone="muted" size="s">
        {t(
          'Только если окно открыли этими клавишами. Вперёд выйдет программа, в которой вы были: останется вставить. Сундук запрётся, как обычно, после простоя.'
        )}
      </Text>
    </div>
  )
}
