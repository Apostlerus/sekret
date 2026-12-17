import icon from './chest.png'

// Значок приложения: сундук с замком (рисует scripts/icon.py)
export function Logo({ size = 28 }: { size?: number }) {
  return <img src={icon} width={size} height={size} alt="" style={{ display: 'block' }} />
}
