import type { Entry } from '@/shared/api'
import { siteLabel } from './site'

// Поиск по записям. Слова — в любом порядке, каждое должно найтись: «прод яндекс», «ольга почта». Ищем по сайту, названию,
// логину, комментарию, своим полям (значение — только у открытых) и по подписям: сундук, вкладки, среда (их передаёт доска)
const norm = (text: string) => text.toLowerCase().replace(/ё/g, 'е')

// Забыли переключить раскладку: «пшерги» → «github», «gjxnf» → «почта»
const EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,."
const RU = 'ёйцукенгшщзхъфывапролджэячсмитьбю'
const swap = (text: string) =>
  [...text]
    .map((c) => {
      const en = EN.indexOf(c)
      const ru = RU.indexOf(c)
      return en >= 0 ? RU[en] : ru >= 0 ? EN[ru] : c
    })
    .join('')

// Насколько слово подходит записи: 3 — с него начинается адрес, 2 — слово внутри адреса или названия, 1 — где-то ещё, 0 — нет
function rank(word: string, name: string, rest: string): number {
  if (name.startsWith(word)) return 3
  if (name.includes(word)) return 2
  return rest.includes(word) ? 1 : 0
}

function run(entries: Entry[], words: string[], labels: (e: Entry) => string) {
  const found: { entry: Entry; score: number }[] = []
  for (const entry of entries) {
    const name = norm(`${siteLabel(entry.site)} ${entry.title}`.trim())
    const fields = entry.fields.map((f) => (f.secret ? f.name : `${f.name} ${f.value}`)).join(' ')
    const rest = norm(`${entry.login} ${entry.note} ${fields} ${labels(entry)}`)
    const ranks = words.map((w) => rank(w, name, rest))
    if (ranks.every((r) => r > 0)) found.push({ entry, score: ranks.reduce((a, b) => a + b, 0) })
  }
  // Лучшие сверху, при равных — прежний порядок: избранное и по алфавиту
  return found.sort((a, b) => b.score - a.score).map((f) => f.entry)
}

export function searchEntries(entries: Entry[], query: string, labels: (e: Entry) => string): Entry[] {
  const words = (text: string) => norm(text).split(/\s+/).filter(Boolean)
  const asked = words(query)
  if (asked.length === 0) return entries
  const found = run(entries, asked, labels)
  return found.length > 0 ? found : run(entries, words(swap(query.toLowerCase())), labels)
}
