import { t } from '@/shared/i18n'
// Главная клавиша сочетаний: Ctrl, на Mac — Cmd
const mac = /Mac/.test(navigator.platform)
export const modKey = mac ? '⌘' : 'Ctrl'
export const mod = (e: { ctrlKey: boolean; metaKey: boolean }) => (mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)

// Общие клавиши в виде, который понимает src-tauri/src/hotkey.rs: 'CmdOrCtrl+Alt+KeyX'. Клавиша — по месту (code), поэтому
// раскладка не важна. Годятся буквы, цифры, F1–F12, пробел и ` (Ё)
const CODE = /^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-2])|Space|Backquote)$/

export type Shortcut = { key: string } | { error: string } | null

// Что нажали: null — ещё держат одни Ctrl, Alt, Shift. Нужны хотя бы две из них: с одной заняли бы чужие Ctrl+C и Alt+F4
export function shortcutOf(e: KeyboardEvent): Shortcut {
  if (/^(Control|Alt|Shift|Meta|OS)/.test(e.code) || /^(Control|Alt|AltGraph|Shift|Meta)$/.test(e.key)) return null
  if (!mac && e.metaKey) return { error: t('Сочетания с Win занимает сама Windows: возьмите Ctrl, Alt, Shift') }
  if (!CODE.test(e.code)) return { error: t('Эта клавиша не подойдёт: нужна буква, цифра, F1–F12 или пробел') }
  const held = [mod(e) || (mac && e.metaKey) ? 'CmdOrCtrl' : '', mac && e.ctrlKey ? 'Control' : '', e.altKey ? 'Alt' : '', e.shiftKey ? 'Shift' : ''].filter(
    Boolean
  )
  if (held.length < 2) return { error: t('Нужны две из клавиш {modKey}, Alt, Shift и ещё одна', { modKey }) }
  return { key: [...held, e.code].join('+') }
}

// 'CmdOrCtrl+Alt+KeyX' → 'Ctrl+Alt+X'
export const shortcutLabel = (key: string) =>
  key
    .split('+')
    .map((k) => (k === 'CmdOrCtrl' ? modKey : k === 'Control' ? 'Ctrl' : k === 'Space' ? t('Пробел') : k === 'Backquote' ? '`' : k.replace(/^(Key|Digit)/, '')))
    .join('+')
