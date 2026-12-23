import { t } from '@/shared/i18n'
import { PasswordInput, Text } from '@/shared/ui'
import s from './PinFields.module.css'

export const PIN_MIN = 4

// Что не так с новым пин-кодом; пусто — всё в порядке
export function pinProblem(pin: string, repeat: string) {
  if ([...pin].length < PIN_MIN) return t('Пин-код — не меньше {PIN_MIN} знаков: цифры или буквы', { PIN_MIN })
  if (pin !== repeat) return t('Пин-коды не совпадают')
  return ''
}

// Новый пин-код и его повтор. Пин-код только для этого устройства: на другие не уходит
export function PinFields({ pin, repeat, onPin, onRepeat }: { pin: string; repeat: string; onPin: (v: string) => void; onRepeat: (v: string) => void }) {
  return (
    <div className={s.root}>
      <div className={s.pair}>
        <PasswordInput name="pin" placeholder={t('Пин-код')} autoComplete="off" value={pin} onChange={(e) => onPin(e.target.value)} />
        <PasswordInput name="pin2" placeholder={t('Ещё раз')} autoComplete="off" value={repeat} onChange={(e) => onRepeat(e.target.value)} />
      </div>
      <Text tone="muted" size="s">
        {t(
          'Не меньше {PIN_MIN} знаков. Пин-код шифрует сундук на этом устройстве; забудете — придётся входить заново по приглашению, личные записи пропадут.',
          { PIN_MIN }
        )}
      </Text>
    </div>
  )
}
