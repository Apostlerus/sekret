import { useEffect, type RefObject } from 'react'
import { api } from '@/shared/api'
import { dialogsSize, followSize, tall } from '@/shared/lib'

const WIDTH = 400

// Окно ровно под форму. Открыли диалог (настройки, «Забыли пин-код») — окно растёт под него, закрыли — ужимается обратно.
// Прежний размер окна помнит и вернёт src-tauri/src/fit.rs, когда откроется сундук
export function useCompactWindow(root: RefObject<HTMLDivElement | null>, card: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let asked = 0
    return followSize(
      () => [root.current, card.current],
      () => {
        const dialogs = dialogsSize()
        const width = Math.max(WIDTH, dialogs.width)
        // Сначала ширина: в узком окне диалог выше, чем будет, окно упрётся в край экрана и сдвинется
        if (width !== asked) {
          asked = width
          if (Math.abs(window.innerWidth - width) > 1) return { width, height: window.innerHeight }
        }
        // Над формой может стоять плашка обновления
        const form = root.current!.getBoundingClientRect().top + window.scrollY + tall(card.current!)
        return { width, height: Math.max(form, dialogs.height) }
      },
      ({ width, height }) => api.compactWindow(width, height)
    )
  }, [root, card])
}
