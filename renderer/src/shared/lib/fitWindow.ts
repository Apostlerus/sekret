const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export interface WindowSize {
  width: number
  height: number
}

// Высота с долями точки: offsetHeight округляет вниз, и при масштабе 125 % не хватает последней
export const tall = (el: Element) => el.getBoundingClientRect().height

// Сколько места просят открытые диалоги, вместе с полями вокруг них: обычный и широкий — shared/ui/Dialog, меню — shared/ui/Menu
export function dialogsSize(): WindowSize {
  const size = { width: 0, height: 0 }
  for (const d of document.querySelectorAll<HTMLElement>('dialog[open]')) {
    const menu = d.dataset.menu !== undefined
    size.width = Math.max(size.width, menu ? 0 : d.dataset.wide === undefined ? 452 : 712)
    // 48 — рамка диалога и отступ, который браузер оставляет ему сверху и снизу; меню встаёт почти к краю
    size.height = Math.max(size.height, tall(d.firstElementChild!) + (menu ? 16 : 48))
  }
  return size
}

// Держит окно по содержимому: меряет, просит размер и повторяет, когда меняется размер блоков watched, появляются
// новые блоки или диалоги. Возвращает «перестать»
export function followSize(watched: () => (Element | null)[], measure: () => WindowSize, send: (size: WindowSize) => Promise<void>) {
  let live = true
  let running = false
  let again = false
  let sent = ''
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
        const next = { width, height: Math.ceil(height) }
        if (next.width + 'x' + next.height !== sent) {
          sent = next.width + 'x' + next.height
          await send(next)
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
    for (const el of watched()) if (el) sizes.observe(el)
    for (const d of document.querySelectorAll('dialog[open]')) sizes.observe(d.firstElementChild!)
    refit()
  }
  const blocks = new MutationObserver(watch)
  blocks.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'data-filtered'] })
  window.addEventListener('focus', back)
  watch()
  return () => {
    live = false
    sizes.disconnect()
    blocks.disconnect()
    window.removeEventListener('focus', back)
  }
}
