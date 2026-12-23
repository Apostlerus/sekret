import { t } from '@/shared/i18n'
import { IconButton, LockIcon } from '@/shared/ui'

// Заблокировать сейчас, не дожидаясь простоя
export function LockButton({ onLock }: { onLock: () => void }) {
  return (
    <IconButton label={t('Заблокировать')} onClick={onLock} data-role="lock">
      <LockIcon />
    </IconButton>
  )
}
