import s from './Logo.module.css'

// Значок меняется вместе с data-skin, даже если окно входа уже открыто.
export function Logo({ size = 28 }: { size?: number }) {
  return <span aria-hidden="true" className={s.logo} style={{ width: size, height: size }} />
}
