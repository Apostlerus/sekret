import type { Entry, Scope } from '@/shared/api'

// Вкладка над списком: все записи, только общие, только личные или корзина
// Своя вкладка — 'tab:<общее или личное>:<id>'
export type ScopeFilter = 'all' | Scope | 'trash' | 'change' | `tab:${Scope}:${string}`

export const tabKey = (scope: Scope, id: string): ScopeFilter => `tab:${scope}:${id}`
// Своя вкладка из значения фильтра: { scope, id } или null
export const customTab = (tab: ScopeFilter): { scope: Scope; id: string } | null => {
  if (!tab.startsWith('tab:')) return null
  const [, scope, id] = tab.split(':')
  return { scope: scope as Scope, id }
}

export const matches = (e: Entry, tab: ScopeFilter, query: string) => {
  const custom = customTab(tab)
  if (custom) {
    if (e.trashed || e.scope !== custom.scope || !(e.tabs || []).includes(custom.id)) return false
  } else if (tab === 'change') {
    if (!e.change || e.trashed) return false
  } else if (tab === 'trash' ? !e.trashed : e.trashed) return false
  if ((tab === 'shared' || tab === 'personal') && e.scope !== tab) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  // Ищем и по своим полям: по названию поля, а у открытых полей — и по значению
  const fields = e.fields.map((f) => (f.secret ? f.name : `${f.name} ${f.value}`)).join(' ')
  return `${e.title} ${e.site} ${e.login} ${e.note} ${fields}`.toLowerCase().includes(q)
}

export const countBy = (entries: Entry[]) => {
  const live = entries.filter((e) => !e.trashed)
  return {
    all: live.length,
    shared: live.filter((e) => e.scope === 'shared').length,
    personal: live.filter((e) => e.scope === 'personal').length,
    trash: entries.length - live.length,
    // «Что сменить»: сколько всего и сколько уже сменили
    change: live.filter((e) => e.change).length,
    changed: live.filter((e) => e.change === 'done').length
  }
}
