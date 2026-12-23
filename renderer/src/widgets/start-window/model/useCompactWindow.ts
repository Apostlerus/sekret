import { useEffect, type RefObject } from 'react'
import { api } from '@/shared/api'
import { dialogsSize, followSize, tall } from '@/shared/lib'

const WIDTH = 400

// Окно ровно под форму. Открыли диалог (настройки, «Забыли пин-код») — окно растёт под него, закрыли — ужимается обратно.
// Прежний размер окна помнит и вернёт src-tauri/src/fit.rs, когда откроется сундук
export function useCompactWindow(root: RefObject<HTMLDivElement | null>, card: RefObject<HTMLDivElement | null>) {
  useEffect(
    () =>
      followSize(
        () => [root.current, card.current],
        () => {
          const dialogs = dialogsSize()
          // Над формой может стоять плашка обновления
          const form = root.current!.getBoundingClientRect().top + window.scrollY + tall(card.current!)
          return { width: Math.max(WIDTH, dialogs.width), height: Math.max(form, dialogs.height) }
        },
        ({ width, height }) => api.compactWindow(width, height)
      ),
    [root, card]
  )
}
