import { useEffect } from 'react'

// Поля, куда пишут: у них остаётся меню системы — вырезать, копировать, вставить
const TEXT = 'textarea, input:not([type=checkbox], [type=radio], [type=range], [type=file])'

// Меню браузера с «Обновить» и «Печать» в окне программы ни к чему. Своё меню у записи — widgets/entry-board
export function useNoBrowserMenu() {
  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      if (!(e.target instanceof Element && e.target.closest(TEXT))) e.preventDefault()
    }
    window.addEventListener('contextmenu', onMenu)
    return () => window.removeEventListener('contextmenu', onMenu)
  }, [])
}
