import { t } from '@/shared/i18n'
// Пауза после неверных пин-кодов растёт ступенями (core/pin.js, STEPS): после 10 подряд — 1 с, 100 — 5 с,
// 200 — минута, 300 — 5 минут, 500 — час, 1000 — сутки

// «12 с», «4 мин», «1 ч 05 мин»
export function pauseText(ms: number) {
  const s = Math.ceil(ms / 1000)
  if (s < 60) return t('{s} с', { s })
  const m = Math.ceil(s / 60)
  if (m < 60) return t('{m} мин', { m })
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? t('{h} ч {m} мин', { h, m: String(rest).padStart(2, '0') }) : t('{h} ч', { h })
}

// Текст после неверного пин-кода: wait — пауза перед следующей попыткой, left — попыток до следующей ступени
export function wrongPinText({ wait, left }: { wait?: number; left?: number }) {
  if (wait) return t('Неверный пин-код. Следующая попытка через {time}', { time: pauseText(wait) })
  return left ? t('Неверный пин-код. Без паузы осталось попыток: {left}', { left }) : t('Неверный пин-код')
}
