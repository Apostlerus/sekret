import { useEffect, type RefObject } from 'react'
import { api } from '@/shared/api'
import { dialogsSize, followSize, tall } from '@/shared/lib'

// При такой ширине шапка и строка записи помещаются в одну строку
const WIDTH = 920

// Окно ровно под список: ни полос прокрутки, ни пустоты внизу (границы — в src-tauri/src/fit.rs). Ищут, выбрали вкладку или
// метку — список короче, но окно стоит на месте. Диалог выше окна — окно подрастает и потом возвращается.
// Размер, который человек выбрал сам, fit.rs не трогает
export function useFitWindow(ready: boolean, main: RefObject<HTMLElement | null>, foot: RefObject<HTMLElement | null>) {
  // Окно было ужато до формы пин-кода: возвращаем ему размер сразу, не дожидаясь записей
  useEffect(() => {
    api.fitWindow(WIDTH, 0).catch(() => {})
  }, [])
  useEffect(() => {
    if (!ready) return
    // Высота полного списка
    let full = 0
    return followSize(
      () => [main.current, ...(main.current?.children ?? [])],
      () => {
        const el = main.current!
        const last = el.lastElementChild!
        const list = last.getBoundingClientRect().bottom + window.scrollY + parseFloat(getComputedStyle(el).paddingBottom) + tall(foot.current!)
        const filtered = !!el.querySelector('[data-filtered]')
        full = filtered ? Math.max(full, list) : list
        return { width: WIDTH, height: Math.max(full, dialogsSize().height) }
      },
      ({ width, height }) => api.fitWindow(width, height)
    )
  }, [ready, main, foot])
}
