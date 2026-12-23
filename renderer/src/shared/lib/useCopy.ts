import { useCallback } from 'react'
import { api } from '@/shared/api'
import { msg, t } from '@/shared/i18n'
import { useToast } from '@/shared/ui'
import { leave } from './leave'

// Через сколько секунд очищать буфер от пароля: выбор в «Настройках», хранится на этом устройстве
export const CLEAR_AFTER_OPTIONS = [
  { seconds: 30, label: msg('30 секунд') },
  { seconds: 60, label: msg('1 минуту') },
  { seconds: 120, label: msg('2 минуты') }
]
const KEY = 'sekret.clearAfter'
const option = () => CLEAR_AFTER_OPTIONS.find((o) => String(o.seconds) === localStorage.getItem(KEY)) ?? CLEAR_AFTER_OPTIONS[1]
export const clearAfterSeconds = () => option().seconds
export const setClearAfterSeconds = (seconds: number) => localStorage.setItem(KEY, String(seconds))

// Копирует в буфер обмена и говорит, что скопировано: copy(login, 'Логин'). entry — это значение из записи: за ним могли
// звать окно клавишами, и тогда оно уходит (./leave.ts)
export function useCopy({ entry = false } = {}) {
  return useCopying(async (text, what) => {
    await navigator.clipboard.writeText(text)
    return what + t(' в буфере обмена')
  }, entry)
}

// То же для паролей и других скрытых значений: мимо журнала буфера, через срок из «Настроек» буфер очищается (src-tauri/src/clip.rs)
export function useCopySecret() {
  return useCopying(async (text, what) => {
    const { seconds, label } = option()
    await api.copySecret(text, seconds)
    return t('{what} в буфере на {time}', { what, time: t(label) })
  }, true)
}

function useCopying(run: (text: string, what: string) => Promise<string>, entry: boolean) {
  const toast = useToast()
  return useCallback(
    async (text: string, what: string) => {
      try {
        toast(await run(text, what))
      } catch {
        return toast(t('Не удалось скопировать'))
      }
      if (entry) await leave().catch(() => {})
    },
    [toast, entry]
  )
}
