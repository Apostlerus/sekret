export { LOCK_AFTER_OPTIONS, lockAfterMinutes, setLockAfterMinutes, useHoldLock, useIdle } from './idle'
export { CLEAR_AFTER_OPTIONS, clearAfterSeconds, setClearAfterSeconds, useCopy, useCopySecret } from './useCopy'

// Байты в мегабайты с запятой: 5,2
export const mb = (bytes: number) => (bytes / 1048576).toFixed(1).replace('.', ',')
