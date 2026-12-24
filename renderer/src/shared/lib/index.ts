import { decimal } from '@/shared/i18n'

export { LOCK_AFTER_OPTIONS, lockAfterMinutes, setLockAfterMinutes, useHoldLock, useIdle } from './idle'
export { leaveAfterCopy, setLeaveAfterCopy, useCalled } from './leave'
export { dialogsSize, followSize, tall } from './fitWindow'
export { useNoBrowserMenu } from './noBrowserMenu'
export { readQr, readQrFrame } from './qr'
export { mod, modKey, shortcutLabel, shortcutOf } from './keys'
export { CLEAR_AFTER_OPTIONS, clearAfterSeconds, setClearAfterSeconds, useCopy, useCopySecret } from './useCopy'

// Байты в мегабайты: 5,2
export const mb = (bytes: number) => decimal(bytes / 1048576, 1)
