import type { Entry, Label } from '@/shared/api'

// Метки записи. Одно название в разных сундуках и в личных — для окна одна метка: сравниваем по labelKey
export const labelsOf = (e: Pick<Entry, 'scope' | 'tabs'>, labels: Label[]) => labels.filter((l) => l.scope === e.scope && (e.tabs || []).includes(l.id))
export const labelKey = (label: Label) => label.name.toLowerCase()
export const hasLabel = (e: Entry, labels: Label[], key: string) => labelsOf(e, labels).some((l) => labelKey(l) === key)

// Прод — красным, чтобы не перепутать; стейдж — цветом скина. Переименованная метка цвет сохраняет
export const labelTone = (label: Label): 'danger' | 'accent' | 'muted' => (label.id === 'envprod' ? 'danger' : label.id === 'envstage' ? 'accent' : 'muted')

// Метки, которые стоят на этих записях: каждое название один раз, по порядку
export function labelsIn(entries: Entry[], labels: Label[]) {
  const used = new Set(entries.flatMap((e) => (e.tabs || []).map((id) => e.scope + ':' + id)))
  const seen = new Set<string>()
  return labels.filter((l) => used.has(l.scope + ':' + l.id) && !seen.has(labelKey(l)) && seen.add(labelKey(l)))
}
