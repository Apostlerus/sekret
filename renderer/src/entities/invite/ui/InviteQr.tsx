import { useMemo } from 'react'
import { encode } from 'uqr'
import { t } from '@/shared/i18n'
import s from './Invite.module.css'

// Код приглашения картинкой. Всегда чёрным по белому, в любом скине: иначе камера его не прочтёт
export function InviteQr({ code }: { code: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(code, { ecc: 'M', border: 4 })
    const path = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')
    return { size, path }
  }, [code])
  return (
    <svg className={s.qr} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={t('QR-код приглашения')} data-role="invite-qr">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
