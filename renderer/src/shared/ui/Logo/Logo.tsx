import { useFestive } from '../Festive/festive'
import s from './Logo.module.css'

// Значок меняется вместе с data-skin, даже если окно входа уже открыто.
// Под Новый год на крышке лежит снег: контур крышки у всех скинов один
export function Logo({ size = 28 }: { size?: number }) {
  const festive = useFestive()
  return (
    <span aria-hidden="true" className={s.logo} style={{ width: size, height: size }}>
      {festive && (
        <svg viewBox="0 0 32 32" className={s.snow} data-role="snow-cap">
          <path
            className={s.drift}
            d="M-0.6 8.6C-0.6 2.6 3.6 -1.2 9.4 -1.2C12 -2.6 15 -2.4 17 -1.6C19.4 -2.2 22 -1.8 23.4 -1C28.6 -0.6 32.6 3 32.6 8.6C32.6 10.8 30.2 11 29.4 9.2C28.6 7.4 26.6 7.2 25.6 8.4C24.8 9.4 25 12 23.4 12C21.8 12 22.2 9 21 7.6C19.6 6 17.4 6.4 16.2 7.4C14.8 8.6 13 8.4 12 7.2C10.6 5.8 8.6 6.4 8 8.2C7.4 10 7.8 13.4 6 13.4C4.2 13.4 5 10 3.8 8.8C2.8 8 2.2 8.6 1.8 9.6C1.2 11 -0.6 10.6 -0.6 8.6Z"
          />
          <path className={s.shade} d="M3 5.4C4.4 2.8 6.8 1.4 9.8 1.2" />
        </svg>
      )}
    </span>
  )
}
