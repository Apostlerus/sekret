import { isTotp, parseTotp, siteUrl, totpCode } from '@/entities/entry'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { useCopy, useCopySecret } from '@/shared/lib'
import { useToast } from '@/shared/ui'

// Что делают с выбранной записью клавишами и из меню по правой кнопке. Нечего копировать — говорим об этом
export function useEntryActions() {
  const copy = useCopy({ entry: true })
  const copySecret = useCopySecret()
  const toast = useToast()
  return {
    password: (e: Entry) => (e.password ? void copySecret(e.password, t('Пароль')) : toast(t('У записи нет пароля'))),
    login: (e: Entry) => (e.login ? void copy(e.login, t('Логин')) : toast(t('У записи нет логина'))),
    code: (e: Entry) => {
      const field = e.fields.find(isTotp)
      const totp = field && parseTotp(field.value)
      return totp ? void copySecret(totpCode(totp, Date.now()), t('Код 2FA')) : toast(t('У записи нет кода 2FA'))
    },
    site: (e: Entry) => {
      const url = siteUrl(e.site)
      return url ? void api.openSite(url).catch((err) => toast(String(err))) : toast(t('У записи не адрес сайта'))
    }
  }
}
