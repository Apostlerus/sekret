import { useEffect, type RefObject } from 'react'
import { api } from '@/shared/api'

// Ширина формы и места под диалог, обычный и широкий, вместе с полями вокруг него
const WIDTH = 400
const DIALOG = 452
const DIALOG_WIDE = 712
// Рамка диалога и отступ, который браузер оставляет ему сверху и снизу
const DIALOG_GAP = 48

// С долями точки: offsetHeight округляет вниз, и при масштабе 125 % не хватает последней
const tall = (el: Element) => el.getBoundingClientRect().height
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// Окно ровно под форму. Открыли диалог (настройки, «Забыли пин-код») — окно растёт под него, закрыли — ужимается обратно.
// Прежний размер окна помнит и вернёт src-tauri/src/fit.rs, когда откроется сундук
export function useCompactWindow(root: RefObject<HTMLDivElement | null>, card: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let live = true
    let running = false
    let again = false
    let sent = ''

    const measure = () => {
      // Над формой может стоять плашка обновления
      let width = WIDTH
      let height = root.current!.getBoundingClientRect().top + window.scrollY + tall(card.current!)
      for (const d of document.querySelectorAll<HTMLElement>('dialog[open]')) {
        width = Math.max(width, d.dataset.wide === undefined ? DIALOG : DIALOG_WIDE)
        height = Math.max(height, tall(d.firstElementChild!) + DIALOG_GAP)
      }
      return { width, height: Math.ceil(height) }
    }
    const fit = async () => {
      if (running) {
        again = true
        return
      }
      running = true
      try {
        // От ширины зависит высота: меряем, пока не сойдётся
        for (let i = 0; live && i < 8; i++) {
          again = false
          const { width, height } = measure()
          const next = width + 'x' + height
          if (next !== sent) {
            sent = next
            await api.compactWindow(width, height)
            await pause(30)
          } else if (!again) break
        }
      } finally {
        running = false
      }
    }
    const refit = () => void fit().catch(() => {})
    // Пока окно было свёрнуто, размер не менялся: вернулись — подгоняем заново
    const back = () => {
      sent = ''
      refit()
    }

    const sizes = new ResizeObserver(refit)
    const watch = () => {
      sizes.disconnect()
      sizes.observe(root.current!)
      sizes.observe(card.current!)
      for (const d of document.querySelectorAll('dialog[open]')) sizes.observe(d.firstElementChild!)
      refit()
    }
    const dialogs = new MutationObserver(watch)
    dialogs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })
    window.addEventListener('focus', back)
    watch()
    return () => {
      live = false
      sizes.disconnect()
      dialogs.disconnect()
      window.removeEventListener('focus', back)
    }
  }, [root, card])
}
