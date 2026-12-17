import { useCallback } from 'react'
import { useToast } from '@/shared/ui'

// Копирует в буфер обмена и говорит, что скопировано: copy(password, 'Пароль')
export function useCopy() {
  const toast = useToast()
  return useCallback(
    async (text: string, what: string) => {
      try {
        await navigator.clipboard.writeText(text)
        toast(what + ' в буфере обмена')
      } catch {
        toast('Не удалось скопировать')
      }
    },
    [toast]
  )
}
