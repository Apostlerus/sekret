import { useEffect, useRef, useState } from 'react'
import { isTotp, parseTotp, siteUrl, totpCode } from '@/entities/entry'
import { api, type Entry } from '@/shared/api'
import { t } from '@/shared/i18n'
import { mod, useCopy, useCopySecret } from '@/shared/lib'
import { useToast } from '@/shared/ui'

// Стрелки выбирают строку, Enter копирует пароль, Shift+Enter — логин, Alt+Enter — код 2FA, Ctrl+Enter открывает сайт.
// Работают из поиска и когда курсор нигде не стоит: в формах, на кнопках и в диалогах клавиши обычные
export function useRowKeys(shown: Entry[], query: string) {
  const keyOf = (e: Entry) => e.scope + e.id
  const [picked, setPicked] = useState<string | null>(null)
  const copy = useCopy({ entry: true })
  const copySecret = useCopySecret()
  const toast = useToast()
  // Ищут — выбрана лучшая находка; стёрли поиск — ничего
  useEffect(() => setPicked(null), [query])
  const at = shown.findIndex((e) => keyOf(e) === picked)
  const index = at >= 0 ? at : query.trim() && shown.length > 0 ? 0 : -1

  const act = (e: Entry, ev: KeyboardEvent) => {
    if (mod(ev)) {
      const url = siteUrl(e.site)
      return url ? void api.openSite(url).catch((err) => toast(String(err))) : toast(t('У записи не адрес сайта'))
    }
    if (ev.shiftKey) return e.login ? void copy(e.login, t('Логин')) : toast(t('У записи нет логина'))
    if (ev.altKey) {
      const field = e.fields.find(isTotp)
      const totp = field && parseTotp(field.value)
      return totp ? void copySecret(totpCode(totp, Date.now()), t('Код 2FA')) : toast(t('У записи нет кода 2FA'))
    }
    return e.password ? void copySecret(e.password, t('Пароль')) : toast(t('У записи нет пароля'))
  }

  const run = (ev: KeyboardEvent) => {
    const on = ev.target instanceof HTMLElement ? ev.target : null
    const free = !on || on === document.body || (on instanceof HTMLInputElement && on.name === 'search')
    if (!free || ev.isComposing || document.querySelector('dialog[open]') || shown.length === 0) return
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      const next = index < 0 ? 0 : index + (ev.key === 'ArrowDown' ? 1 : -1)
      setPicked(keyOf(shown[Math.max(0, Math.min(shown.length - 1, next))]))
    } else if (ev.key === 'Enter' && index >= 0 && !ev.repeat) {
      ev.preventDefault()
      act(shown[index], ev)
    }
  }
  const latest = useRef(run)
  latest.current = run
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => latest.current(ev)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return index >= 0 ? keyOf(shown[index]) : null
}
