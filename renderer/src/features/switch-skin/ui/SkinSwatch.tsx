import { cx, type SkinId } from '@/shared/ui'
import s from './SkinPicker.module.css'

// Образец скина: маленькое окошко, нарисованное токенами этого скина (data-skin на самом образце)
export function SkinSwatch({ skin, title, hint, selected, onClick }: { skin: SkinId; title: string; hint: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" data-skin={skin} className={cx(s.swatch, selected && s.selected)} onClick={onClick} aria-pressed={selected} title={hint}>
      <span className={s.head} />
      <span className={s.row}>
        <span className={s.letter} />
        <span className={s.line} />
      </span>
      <span className={s.row}>
        <span className={cx(s.letter, s.personal)} />
        <span className={s.line} />
      </span>
      <span className={s.button} />
      <span className={s.name}>{title}</span>
    </button>
  )
}
