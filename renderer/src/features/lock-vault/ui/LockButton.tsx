import { IconButton, LockIcon } from '@/shared/ui'

// Заблокировать сейчас, не дожидаясь простоя
export function LockButton({ onLock }: { onLock: () => void }) {
  return (
    <IconButton label="Заблокировать" onClick={onLock} data-role="lock">
      <LockIcon />
    </IconButton>
  )
}
