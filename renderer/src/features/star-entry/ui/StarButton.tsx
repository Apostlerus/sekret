import { useVault } from '@/entities/vault'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { IconButton, StarIcon, useToast } from '@/shared/ui'
import s from './StarButton.module.css'

// Избранное всегда наверху списка. У каждого своё, команда его не видит
export function useStar() {
  const { refresh } = useVault()
  const toast = useToast()
  return (entry: Entry) =>
    void api
      .star(entry.id, !entry.star)
      .then(refresh)
      .catch((e) => toast(String(e)))
}
export const starLabel = (entry: Entry) => (entry.star ? t('Убрать из избранного') : t('В избранное'))

// Звёздочка в карточке
export function StarButton({ entry }: { entry: Entry }) {
  const star = useStar()
  return (
    <IconButton
      label={starLabel(entry)}
      size="s"
      aria-pressed={entry.star}
      className={entry.star ? s.on : undefined}
      data-role="star"
      onClick={() => star(entry)}
    >
      <StarIcon filled={entry.star} />
    </IconButton>
  )
}
