import { useEffect, useMemo, useState } from 'react'
import { parseTotp, totpCode, totpLeft } from './totp'

// Текущий код поля и сколько секунд он ещё живёт; null — ключ не разобрать
export function useTotp(link: string) {
  const totp = useMemo(() => parseTotp(link), [link])
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const step = totp ? Math.floor(now / 1000 / totp.period) : 0
  const code = useMemo(() => (totp ? totpCode(totp, step * totp.period * 1000) : ''), [totp, step])
  return totp ? { code, left: totpLeft(totp, now) } : null
}
