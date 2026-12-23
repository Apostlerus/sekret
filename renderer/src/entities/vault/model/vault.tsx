import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Entry, type Label, type Role, type Scope, type VaultInfo } from '@/shared/api'
import { useLang } from '@/shared/i18n'
import { find, inLang, isOpen, labelled, type Vault } from './list'

interface VaultState {
  info: VaultInfo | null
  // Все сундуки этого компьютера и только открытые
  all: Vault[]
  vaults: Vault[]
  // Роль в сундуке; личные записи — свои, там человек сам себе админ
  roleIn: (scope: Scope) => Role | null
  // Сундук, чья вкладка открыта; null — открыто что-то другое
  current: Scope | null
  setCurrent: (scope: Scope | null) => void
  entries: Entry[]
  // Метки: прод, стейдж, тест и свои; у каждого сундука и у личных записей отдельно
  labels: Label[]
  // Перечитать записи и состояние: после своей правки
  refresh: () => Promise<void>
  stopped: boolean
  // Записи уже прочитаны хотя бы раз
  loaded: boolean
}

const VaultContext = createContext<VaultState | null>(null)

// Открытый сундук: записи и состояние. Ядро сообщает об изменениях событием update — тогда перечитываем
export function VaultProvider({ initial, children }: { initial: VaultInfo; children: ReactNode }) {
  const lang = useLang()
  const [info, setInfo] = useState<VaultInfo | null>(initial)
  const [current, setCurrent] = useState<Scope | null>(null)
  const all = useMemo(() => labelled(info), [info, lang])
  const vaults = useMemo(() => all.filter(isOpen), [all])
  const roleIn = useCallback((scope: Scope) => (scope === 'personal' ? 'admin' : (find(vaults, scope)?.role ?? null)), [vaults])
  const [entries, setEntries] = useState<Entry[]>([])
  const [stored, setLabels] = useState<Label[]>([])
  const labels = useMemo(() => inLang(stored), [stored, lang])
  const [stopped, setStopped] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    const [list, next, labelList] = await Promise.all([api.list(), api.info(), api.labels()])
    setEntries(list)
    setLabels(labelList)
    setInfo(next)
    setLoaded(true)
  }, [])

  useEffect(() => {
    let off: (() => void) | undefined
    let alive = true
    api
      .onCore((e) => {
        if (e.event === 'update' && e.data) void refresh()
        if (e.event === 'peers')
          setInfo((i) => (i ? { ...i, vaults: i.vaults?.map((v) => (v.scope === e.data.scope ? { ...v, peers: e.data.peers } : v)) } : i))
        if (e.event === 'stopped') setStopped(true)
      })
      .then((unlisten) => (alive ? (off = unlisten) : unlisten()))
    void refresh()
    return () => {
      alive = false
      off?.()
    }
  }, [refresh])

  return (
    <VaultContext.Provider value={{ info, all, vaults, roleIn, current, setCurrent, entries, labels, refresh, stopped, loaded }}>
      {children}
    </VaultContext.Provider>
  )
}

export function useVault() {
  const state = useContext(VaultContext)
  if (!state) throw new Error('useVault вне VaultProvider')
  return state
}
