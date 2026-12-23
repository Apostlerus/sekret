// Одноразовые коды 2FA (TOTP, RFC 6238). Ключ лежит в обычном скрытом поле записи ссылкой otpauth://totp/…?secret=…:
// её понимают и другие программы, а ядру и прежним версиям Секретницы о кодах знать не надо.
// Считаем сами, без crypto.subtle: у окна на macOS свой адрес (tauri://), и там его может не быть
import { hmac } from '@noble/hashes/hmac.js'
import { sha1 } from '@noble/hashes/legacy.js'
import { sha256, sha512 } from '@noble/hashes/sha2.js'
import type { Field } from '@/shared/api'
import { t } from '@/shared/i18n'

const HASHES = { SHA1: sha1, SHA256: sha256, SHA512: sha512 }
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const LINK = /^otpauth:\/\//i

export interface Totp {
  key: Uint8Array
  algorithm: keyof typeof HASHES
  digits: number
  period: number
}

export const isTotp = (f: Pick<Field, 'value'>) => LINK.test(f.value)

function base32(text: string): Uint8Array | null {
  const clean = text.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase()
  if (clean.length < 8 || [...clean].some((c) => !ALPHABET.includes(c))) return null
  const out: number[] = []
  let bits = 0
  let value = 0
  for (const c of clean) {
    value = ((value << 5) | ALPHABET.indexOf(c)) & 0xfff
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out.push((value >> bits) & 0xff)
    }
  }
  return new Uint8Array(out)
}

// Ссылка → настройки кода; null — не разобрать
export function parseTotp(link: string): Totp | null {
  if (!/^otpauth:\/\/totp\//i.test(link)) return null
  const query = new URLSearchParams(link.split('?')[1]?.split('#')[0] ?? '')
  const get = (name: string) => [...query].find(([k]) => k.toLowerCase() === name)?.[1] ?? ''
  const key = base32(get('secret'))
  const algorithm = (get('algorithm') || 'SHA1').toUpperCase().replace('-', '') as keyof typeof HASHES
  const digits = Number(get('digits') || 6)
  const period = Number(get('period') || 30)
  if (!key || !(algorithm in HASHES) || ![6, 7, 8].includes(digits) || !Number.isInteger(period) || period < 5 || period > 300) return null
  return { key, algorithm, digits, period }
}

// Что ввели или прочли из QR-кода → ссылка для записи. Непонятное — ошибка словами для человека
export function toTotpLink(text: string): string {
  const value = text.trim()
  if (/^otpauth-migration:/i.test(value))
    throw t('Это перенос сразу нескольких кодов из Google Authenticator. Нужен QR-код или ключ одного сайта: его показывает сам сайт в настройках входа')
  if (/^otpauth:\/\/hotp\//i.test(value)) throw t('Это коды по счётчику (HOTP), а Секретница умеет только коды по времени')
  const link = LINK.test(value) ? value : 'otpauth://totp/?secret=' + value.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase()
  if (!parseTotp(link)) throw t('Ключ 2FA не распознан: нужен ключ из букв и цифр 2–7, ссылка otpauth:// или снимок QR-кода')
  return link
}

// То же без ошибки: '' — не распознано
export const totpLink = (text: string) => {
  try {
    return toTotpLink(text)
  } catch {
    return ''
  }
}

// Код на момент at (мс)
export function totpCode(t: Totp, at: number): string {
  const counter = new Uint8Array(8)
  new DataView(counter.buffer).setBigUint64(0, BigInt(Math.floor(at / 1000 / t.period)))
  const mac = hmac(HASHES[t.algorithm], t.key, counter)
  const from = mac[mac.length - 1] & 15
  const number = new DataView(mac.buffer, mac.byteOffset).getUint32(from) & 0x7fffffff
  return String(number % 10 ** t.digits).padStart(t.digits, '0')
}

export const totpLeft = (t: Totp, at: number) => t.period - (Math.floor(at / 1000) % t.period)

// 123456 → «123 456»: так легче прочесть и набрать
export const spaced = (code: string) => code.slice(0, Math.ceil(code.length / 2)) + ' ' + code.slice(Math.ceil(code.length / 2))
