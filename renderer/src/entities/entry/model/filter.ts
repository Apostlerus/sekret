import type { Entry, Scope } from '@/shared/api'

// Вкладка над списком: 'all', 'trash', 'change' («Что сменить») или сундук (Scope)
export type ScopeFilter = string
export const isVaultTab = (tab: ScopeFilter) => !['all', 'trash', 'change'].includes(tab)

export const inTab = (e: Entry, tab: ScopeFilter) => {
  if (tab === 'change') {
    if (!e.change || e.trashed) return false
  } else if (tab === 'trash' ? !e.trashed : e.trashed) return false
  return !isVaultTab(tab) || e.scope === tab
}

export const countBy = (entries: Entry[]) => {
  const live = entries.filter((e) => !e.trashed)
  return {
    all: live.length,
    in: (scope: Scope) => live.filter((e) => e.scope === scope).length,
    trash: entries.length - live.length,
    // «Что сменить»: сколько всего и сколько уже сменили
    change: live.filter((e) => e.change).length,
    changed: live.filter((e) => e.change === 'done').length
  }
}
