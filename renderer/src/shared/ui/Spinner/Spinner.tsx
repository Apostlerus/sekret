import s from './Spinner.module.css'

// Крутится, пока ждём. Цвет и размер — от текста рядом, как у значков
export function Spinner() {
  return <span className={s.root} aria-hidden="true" data-role="spinner" />
}
