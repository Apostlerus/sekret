// Контраст текста во всех скинах, прямо в витрине: что читается хуже 4,5 : 1.
// npm run kit, открыть kit.html?app&noupdate, ввести 000000 и в консоли браузера:
//   await import('/@fs/<папка проекта>/tools/contrast.js'); await contrast()
// Пустой ответ — всё в порядке. Меряет то, что сейчас на экране: диалоги откройте и повторите.
{
  const cv = document.createElement('canvas')
  cv.width = cv.height = 1
  const cx = cv.getContext('2d', { willReadFrequently: true })
  const rgba = (c) => {
    const m = c.match(/^rgba?\(([^)]+)\)/)
    if (m) {
      const p = m[1]
        .split(/[ ,\/]+/)
        .filter(Boolean)
        .map(Number)
      return [p[0], p[1], p[2], p[3] ?? 1]
    }
    cx.clearRect(0, 0, 1, 1)
    cx.fillStyle = c
    cx.fillRect(0, 0, 1, 1)
    const d = cx.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1)
  const lum = (c) => {
    const f = c.slice(0, 3).map((v) => {
      v /= 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]
  }
  const cr = (a, b) => {
    const x = lum(a),
      y = lum(b)
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
  }
  const stops = (i) => (/gradient/.test(i) ? [...i.matchAll(/rgba?\([^)]+\)|color\([^)]+\)/g)].map((m) => rgba(m[0])) : [])
  const bgs = (el) => {
    const ch = []
    for (let e = el; e; e = e.parentElement) ch.push(e)
    let set = [[255, 255, 255, 1]]
    for (const e of ch.reverse()) {
      const s = getComputedStyle(e),
        c = rgba(s.backgroundColor)
      if (c[3] > 0) set = set.map((b) => over(c, b))
      const st = stops(s.backgroundImage).filter((x) => x[3] >= 0.3)
      if (st.length) set = set.flatMap((b) => st.map((x) => over(x, b))).slice(0, 24)
    }
    return set
  }
  const fg = (el, p) => {
    const s = getComputedStyle(el, p),
      c = rgba(s.color)
    let o = p ? Number(s.opacity) : 1
    for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity)
    return [c[0], c[1], c[2], c[3] * o]
  }
  const name = (el) => {
    const e = el.closest('[class]')
    const c = [...e.classList]
      .map((x) => x.replace(/-module_/, '.').replace(/_[^_]*$/, ''))
      .filter((x) => !/truncate|default|\.m$/.test(x))
      .join(' ')
    const r = el.closest('[data-role]')?.dataset.role
    return (el.closest('dialog') ? 'окно ' : el.closest('header') ? 'шапка ' : el.closest('[data-selected]') ? 'выбрана ' : '') + c + (r ? ' [' + r + ']' : '')
  }
  const measure = (low) => {
    const out = {}
    const one = (el, c, key, ex) => {
      const v = Math.min(...bgs(el).map((b) => cr(over(c, b), b)))
      if (v < low && (!(key in out) || v < out[key][0])) out[key] = [Math.round(v * 100) / 100, ex]
    }
    // Вся страница, а не #root: диалоги и меню лежат рядом с ним, в конце body
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (w.nextNode()) {
      const n = w.currentNode,
        el = n.parentElement
      if (!n.data.trim() || /^(SCRIPT|STYLE)$/.test(el.tagName) || !el.checkVisibility() || el.closest(':disabled')) continue
      const c = fg(el)
      if (c[3] < 0.05) continue
      one(el, c, name(el), n.data.trim().slice(0, 22))
    }
    for (const i of document.querySelectorAll('input,textarea'))
      if (i.placeholder && i.checkVisibility()) one(i, fg(i, '::placeholder'), 'подсказка в поле', i.placeholder.slice(0, 16))
    return out
  }
  window.SKIN_IDS = ['paper', 'graphite', 'forest', 'chest', 'nord', 'retro', 'terminal', 'player', 'synthwave', 'cyberpunk', 'wood', 'metal', 'stone', 'gold']
  window.contrast = async (low = 4.5) => {
    const all = {},
      root = document.documentElement,
      cur = root.dataset.skin
    const still = document.head.appendChild(document.createElement('style'))
    still.textContent = '*{transition:none!important}'
    for (const k of SKIN_IDS) {
      root.dataset.skin = k
      await new Promise((r) => setTimeout(r, 60))
      const m = measure(low)
      if (Object.keys(m).length) all[k] = m
    }
    root.dataset.skin = cur
    still.remove()
    return all
  }
}
