import { useId } from 'react'
import { useAwake } from '@/shared/lib/awake'
import { cx } from '../lib/cx'
import { useFestive } from './festive'
import s from './Garland.module.css'

// Дуга провода с тремя лампочками. Высота лампочки — точка на самой дуге
const SAG = 18
const LAMPS = [0.17, 0.5, 0.83].map((at) => ({ at, y: 2 * at * (1 - at) * SAG - 1, turn: (0.5 - at) * 27 }))

// Гирлянда по верхнему краю блока-хозяина. Места не занимает и щелчков не ловит. span — ширина дуги; live — огни медленно переливаются
export function Garland({ width, span = 80, live, className }: { width: number; span?: number; live?: boolean; className?: string }) {
  const id = useId()
  const awake = useAwake()
  if (!useFestive()) return null
  const spans = Array.from({ length: Math.ceil(width / span) }, (_, i) => i)
  return (
    <span className={cx(s.root, live && s.live, live && !awake && s.still, className)} aria-hidden="true" data-role="garland">
      <svg width={spans.length * span} height={30}>
        <defs>
          {[0, 1, 2, 3].map((n) => (
            <radialGradient key={n} id={`${id}${n}`} className={s[`lamp${n}`]}>
              <stop offset="0.25" stopColor="var(--lamp)" />
              <stop offset="1" stopColor="var(--lamp)" stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        {spans.map((i) => (
          <g key={i} transform={`translate(${i * span} 0)`}>
            <path className={s.wire} d={`M0 -1Q${span / 2} ${SAG - 1} ${span} -1`} />
            {LAMPS.map((l, j) => {
              const n = (i * LAMPS.length + j) % 4
              return (
                <g key={j} className={cx(s.lamp, s[`lamp${n}`])} transform={`translate(${l.at * span} ${l.y}) rotate(${l.turn})`}>
                  <circle className={s.halo} cy={6.5} r={12} fill={`url(#${id}${n})`} />
                  <path className={s.glass} d="M-2 2.2C-4.2 4.6 -3.9 8.4 0 11.4C3.9 8.4 4.2 4.6 2 2.2Z" />
                  <path className={s.shine} d="M-1.5 4.4C-2.1 5.5 -2 6.7 -1.5 7.6" />
                  <rect className={s.cap} x={-2} y={-0.8} width={4} height={3.2} rx={0.8} />
                </g>
              )
            })}
          </g>
        ))}
      </svg>
    </span>
  )
}
