import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, type Entry, type VaultInfo, type VaultTab } from '@/shared/api'

interface VaultState {
  info: VaultInfo | null
  entries: Entry[]
  // Свои вкладки: общие и личные
  tabs: VaultTab[]
  // Перечитать записи и состояние: после своей правки
  refresh: () => Promise<void>
  stopped: boolean
  // Записи уже прочитаны хотя бы раз
  loaded: boolean
}

const VaultContext = createContext<VaultState | null>(null)

// Открытый сундук: записи и состояние. Ядро сообщает об изменениях событием update — тогда перечитываем
export function VaultProvider({ initial, children }: { initial: VaultInfo; children: ReactNode }) {
  const [info, setInfo] = useState<VaultInfo | null>(initial)
  const [entries, setEntries] = useState<Entry[]>([])
  const [tabs, setTabs] = useState<VaultTab[]>([])
  const [stopped, setStopped] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    const [list, next, tabList] = await Promise.all([api.list(), api.info(), api.tabs()])
    setEntries(list)
    setTabs(tabList)
    setInfo(next)
    setLoaded(true)
  }, [])

  useEffect(() => {
    let off: (() => void) | undefined
    let alive = true
    api
      .onCore((e) => {
        if (e.event === 'update' && e.data) void refresh()
        if (e.event === 'peers') setInfo((i) => (i ? { ...i, peers: e.data } : i))
        if (e.event === 'stopped') setStopped(true)
      })
      .then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    void refresh()
    return () => {
      alive = false
      off?.()
    }
  }, [refresh])

  return <VaultContext.Provider value={{ info, entries, tabs, refresh, stopped, loaded }}>{children}</VaultContext.Provider>
}

export function useVault() {
  const state = useContext(VaultContext)
  if (!state) throw new Error('useVault вне VaultProvider')
  return state
}
