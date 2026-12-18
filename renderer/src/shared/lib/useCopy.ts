import { useCallback } from 'react'
import { api } from '@/shared/api'
import { useToast } from '@/shared/ui'

// Копирует в буфер обмена и говорит, что скопировано: copy(login, 'Логин')
export function useCopy() {
  return useCopying(async (text, what) => {
    await navigator.clipboard.writeText(text)
    return what + ' в буфере обмена'
  })
}

// То же для паролей и других скрытых значений: мимо журнала буфера, через 30 секунд буфер очищается (src-tauri/src/clip.rs)
export function useCopySecret() {
  return useCopying(async (text, what) => `${what} в буфере на ${await api.copySecret(text)} секунд`)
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
