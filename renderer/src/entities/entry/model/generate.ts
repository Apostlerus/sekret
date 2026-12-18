// Генератор паролей: случайность — из crypto.getRandomValues, все знаки равновероятны
export interface PasswordRules {
  length: number
  upper: boolean
  digits: boolean
  symbols: boolean
  // Без знаков, которые путают на глаз: l, I, 1, O, o, 0
  clear: boolean
}

export const MIN_LENGTH = 8
export const MAX_LENGTH = 64
const DEFAULT: PasswordRules = { length: 20, upper: true, digits: true, symbols: true, clear: true }
const KEY = 'sekret.passwordRules'

// Правила помнит это устройство; сам пароль никуда не записывается
export function loadRules(): PasswordRules {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}')
    const length = Number(saved.length)
    const flag = (k: 'upper' | 'digits' | 'symbols' | 'clear') => (typeof saved[k] === 'boolean' ? saved[k] : DEFAULT[k])
    return {
      length: length >= MIN_LENGTH && length <= MAX_LENGTH ? Math.round(length) : DEFAULT.length,
      upper: flag('upper'),
      digits: flag('digits'),
      symbols: flag('symbols'),
      clear: flag('clear')
    }
  } catch {
    return DEFAULT
  }
}
export const saveRules = (rules: PasswordRules) => localStorage.setItem(KEY, JSON.stringify(rules))

// Случайное число от 0 до n-1. Остаток от деления сделал бы первые знаки чаще, поэтому лишний хвост отбрасываем
function below(n: number): number {
  const limit = 2 ** 32 - (2 ** 32 % n)
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return buf[0] % n
}

export function generatePassword(rules: PasswordRules): string {
  const strip = (set: string) => (rules.clear ? set.replace(/[lI1Oo0]/g, '') : set)
  const sets = [strip('abcdefghijklmnopqrstuvwxyz')]
  if (rules.upper) sets.push(strip('ABCDEFGHIJKLMNOPQRSTUVWXYZ'))
  if (rules.digits) sets.push(strip('0123456789'))
  if (rules.symbols) sets.push('!@#$%^&*-_=+?')
  const all = sets.join('')
  // Сайты требуют каждый вид знаков: не попал какой-то — берём новый пароль целиком, так равновероятность не портится
  for (;;) {
    const password = Array.from({ length: rules.length }, () => all[below(all.length)]).join('')
    if (sets.every((set) => [...password].some((c) => set.includes(c)))) return password
  }
}
