import { useVault } from '@/entities/vault'
import { useCopy } from '@/shared/lib'
import { Button, InviteIcon } from '@/shared/ui'

// «Пригласить»: копирует приглашение в сундук. Передать его человеку — дело того, кто приглашает
export function InviteButton() {
  const { info } = useVault()
  const copy = useCopy()
  return (
    <Button icon={<InviteIcon />} disabled={!info} onClick={() => info && copy(info.invite, 'Приглашение')} data-role="invite">
      Пригласить
    </Button>
  )
}
