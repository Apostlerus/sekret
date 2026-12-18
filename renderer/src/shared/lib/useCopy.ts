import { useCallback } from 'react'
import { api } from '@/shared/api'
import { useToast } from '@/shared/ui'

// Через сколько секунд очищать буфер от пароля: выбор в «Настройках», хранится на этом устройстве
export const CLEAR_AFTER_OPTIONS = [
  { seconds: 30, label: '30 секунд' },
  { seconds: 60, label: '1 минуту' },
  { seconds: 120, label: '2 минуты' }
]
const KEY = 'sekret.clearAfter'
const option = () => CLEAR_AFTER_OPTIONS.find((o) => String(o.seconds) === localStorage.getItem(KEY)) ?? CLEAR_AFTER_OPTIONS[1]
export const clearAfterSeconds = () => option().seconds
export const setClearAfterSeconds = (seconds: number) => localStorage.setItem(KEY, String(seconds))

// Копирует в буфер обмена и говорит, что скопировано: copy(login, 'Логин')
export function useCopy() {
  return useCopying(async (text, what) => {
    await navigator.clipboard.writeText(text)
    return what + ' в буфере обмена'
  })
}

// То же для паролей и других скрытых значений: мимо журнала буфера, через срок из «Настроек» буфер очищается (src-tauri/src/clip.rs)
export function useCopySecret() {
  return useCopying(async (text, what) => {
    const { seconds, label } = option()
    await api.copySecret(text, seconds)
    return `${what} в буфере на ${label}`
  })
}

function useCopying(run: (text: string, what: string) => Promise<string>) {
  const toast = useToast()
  return useCallback(
    async (text: string, what: string) => {
      try {
        toast(await run(text, what))
      } catch {
        toast('Не удалось скопировать')
      }
    },
    [toast]
  )
}
