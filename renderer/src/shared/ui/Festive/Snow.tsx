import { useAwake } from '@/shared/lib/awake'
import { cx } from '../lib/cx'
import { useFestive } from './festive'
import s from './Snow.module.css'

// Место в полосе справа от названия, размер, срок падения и сдвиг во времени: подобраны руками, чтобы снег шёл редко и не строем
const FLAKES = [
  [2, 9, 9, 2],
  [16, 13, 11, 8.5],
  [31, 10, 8, 5],
  [47, 14, 12, 1.5],
  [62, 9, 10, 7],
  [76, 12, 9, 3.5],
  [90, 10, 11, 9.5]
]

// Редкий снег в пустом месте справа от названия. На текст не заходит: на тёмных скинах подпись поверх снежинки не прочесть
export function Snow() {
  const awake = useAwake()
  if (!useFestive()) return null
  return (
    <span className={cx(s.root, !awake && s.still)} aria-hidden="true" data-role="snow">
      {FLAKES.map(([left, size, fall, shift]) => (
        <svg
          key={left}
          viewBox="-8 -8 16 16"
          className={s.flake}
          style={{ left: `${left}%`, width: size, animationDuration: `${fall}s`, animationDelay: `-${shift}s` }}
        >
          {[0, 60, 120].map((a) => (
            <path key={a} transform={`rotate(${a})`} d="M0 -7V7M-2.2 -5.8L0 -3.8L2.2 -5.8M-2.2 5.8L0 3.8L2.2 5.8" />
          ))}
        </svg>
      ))}
    </span>
  )
}
