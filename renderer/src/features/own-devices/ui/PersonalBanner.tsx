import { useState } from 'react'
import { useVault } from '@/entities/vault'
import { api } from '@/shared/api'
import { t } from '@/shared/i18n'
import { Banner, Button, Text, useToast } from '@/shared/ui'

// Этот компьютер отключили от своих: личных записей здесь больше нет, но можно завести новые
export function PersonalBanner() {
  const { info, refresh } = useVault()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const mine = info?.mine
  if (!mine?.revoked && !mine?.orphan) return null

  const renew = async () => {
    setBusy(true)
    try {
      await api.personalRenew()
      await refresh()
    } catch (e) {
      toast(String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div data-role="personal-off">
      <Banner
        tone="danger"
        title={mine.revoked ? t('Этот компьютер отключили от ваших устройств') : t('Личные записи переехали без этого компьютера')}
        action={
          <Button disabled={busy} onClick={renew} data-role="personal-renew">
            {t('Начать заново')}
          </Button>
        }
      >
        <Text size="s">
          {t(
            'Личные записи с него стёрты, на остальных ваших компьютерах они остались. Чтобы вернуть их, возьмите там код и введите его здесь: «Настройки», раздел «Мои устройства». «Начать заново» заведёт пустые личные записи.'
          )}
        </Text>
      </Banner>
    </div>
  )
}
