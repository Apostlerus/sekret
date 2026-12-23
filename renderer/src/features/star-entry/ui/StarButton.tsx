import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { IconButton, StarIcon, useToast } from '@/shared/ui'
import s from './StarButton.module.css'

// Звёздочка: избранное всегда наверху списка. У каждого своё, команда его не видит
export function StarButton({ entry }: { entry: Entry }) {
  const { refresh } = useVault()
  const toast = useToast()
  return (
    <IconButton
      label={entry.star ? t('Убрать из избранного') : t('В избранное')}
      size="s"
      aria-pressed={entry.star}
      className={entry.star ? s.on : undefined}
      data-role="star"
      onClick={() =>
        api
          .star(entry.id, !entry.star)
          .then(refresh)
          .catch((e) => toast(String(e)))
      }
    >
      <StarIcon filled={entry.star} />
    </IconButton>
  )
}
