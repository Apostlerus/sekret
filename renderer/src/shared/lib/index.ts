export { LOCK_AFTER_OPTIONS, lockAfterMinutes, setLockAfterMinutes, useHoldLock, useIdle } from './idle'
export { leaveAfterCopy, setLeaveAfterCopy, useCalled } from './leave'
export { dialogsSize, followSize, tall } from './fitWindow'
export { readQr, readQrFrame } from './qr'
export { mod, modKey, shortcutLabel, shortcutOf } from './keys'
export { CLEAR_AFTER_OPTIONS, clearAfterSeconds, setClearAfterSeconds, useCopy, useCopySecret } from './useCopy'

// «1 запись», «2 записи», «5 записей»
export const plural = (n: number, one: string, few: string, many: string) => {
  const d = n % 10
  const h = n % 100
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`
}

// Байты в мегабайты с запятой: 5,2
export const mb = (bytes: number) => (bytes / 1048576).toFixed(1).replace('.', ',')
