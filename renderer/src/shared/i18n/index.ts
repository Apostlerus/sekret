import { useSyncExternalStore } from 'react'
import { en, enCore } from './en'

// Язык окна: русский или английский. Русский текст пишем прямо в коде, он же — ключ перевода: t('Ждём {name}', { name }).
// Перевод — в en.ts; нет его — покажем русский. Чего не хватает и что лишнее, говорит `npm run i18n` (scripts/i18n.mjs).
//
//   t(…)        текст на языке окна
//   msg(…)      то же слово для списка на уровне модуля: язык там ещё не выбран, поэтому переводят при показе — t(x.title)
//   plural(…)   «1 запись», «2 записи», «5 записей»; в en.ts ключ — 'запись|записи|записей', перевод — 'entry|entries'
//   quoted(…)   название в кавычках
//   tr(…)       ошибка ядра или программы: они приходят по-русски (shared/api/bridge.ts)
export type Lang = 'ru' | 'en'
export const LANGS: { id: Lang; title: string }[] = [
  { id: 'ru', title: 'Русский' },
  { id: 'en', title: 'English' }
]

const KEY = 'sekret.lang'
const read = (): Lang | null => {
  const saved = localStorage.getItem(KEY)
  return saved === 'ru' || saved === 'en' ? saved : null
}

let lang: Lang = read() ?? 'ru'
const listeners = new Set<() => void>()

export const currentLang = () => lang
export const useLang = () => useSyncExternalStore((on) => (listeners.add(on), () => listeners.delete(on)), currentLang)

export function setLang(next: Lang) {
  localStorage.setItem(KEY, next)
  lang = next
  document.documentElement.lang = next
  listeners.forEach((on) => on())
}

// Язык ещё не выбирали. Сундук уже есть — значит, работали по-русски, так и оставим; новым людям — язык их системы
export function guessLang(hasVault: boolean) {
  if (read()) return
  setLang(hasVault || /^(ru|be|uk|kk)\b/i.test(navigator.language) ? 'ru' : 'en')
}

type Values = Record<string, unknown>
const fill = (text: string, values?: Values) =>
  values ? text.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? (values[name] || values[name] === 0 ? String(values[name]) : '') : whole)) : text

export const msg = (text: string) => text
// Одно русское слово, а перевода два: 'Сундук' — Vault, 'Сундук@@скин' — Chest. Хвост с @@ человек не видит
const plain = (text: string) => text.replace(/@@.*$/, '')
export const t = (text: string, values?: Values) => fill(lang === 'en' ? (en[text] ?? enCore[text] ?? plain(text)) : plain(text), values)

export function plural(n: number, one: string, few: string, many: string) {
  if (lang === 'en') {
    const [single, several] = (en[`${one}|${few}|${many}`] ?? `${one}|${many}`).split('|')
    return `${n} ${n === 1 ? single : several}`
  }
  const d = n % 10
  const h = n % 100
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`
}

// Название в кавычках языка: «Команда» и “Команда”
export const quoted = (name: string) => (lang === 'en' ? `“${name}”` : `«${name}»`)

// Дата и числа — по правилам языка
export const locale = () => (lang === 'en' ? 'en-GB' : 'ru-RU')
export const decimal = (n: number, digits: number) => n.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })
export const dateTime = (at: number) => new Date(at).toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

// Ошибки с подставленными словами: 'Нет такого запроса: {method}' подходит к любому такому тексту
const patterns = Object.keys(enCore)
  .filter((key) => key.includes('{'))
  .map((key) => ({
    text: enCore[key],
    names: [...key.matchAll(/\{(\w+)\}/g)].map((m) => m[1]),
    test: new RegExp('^' + key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '(.+?)') + '$', 's')
  }))

export function tr(error: string): string {
  if (lang === 'ru') return error
  const exact = enCore[error] ?? en[error]
  if (exact) return exact
  for (const { text, names, test } of patterns) {
    const found = test.exec(error)
    if (found) return fill(text, Object.fromEntries(names.map((name, i) => [name, tr(found[i + 1])])))
  }
  return error
}
