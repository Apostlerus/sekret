// Что отдаёт ядро (core/main.js) и окно Tauri (src-tauri/src). Имена полей — как в ядре.

export type Scope = 'shared' | 'personal'

// Запись сундука. by — первые 8 знаков журнала того, кто поменял запись последним
export interface Entry {
  id: string
  title: string
  site: string
  login: string
  password: string
  version: number
  by: string
  scope: Scope
}

export interface NewEntry {
  id?: string
  scope: Scope
  title: string
  site: string
  login: string
  password: string
}

export interface VaultInfo {
  invite: string
  writable: boolean
  peers: number
  length: number
  accepted?: boolean
}

// Состояние обновления (src-tauri/src/update.rs)
export interface UpdateStatus {
  state: 'off' | 'none' | 'available' | 'loading' | 'installing' | 'error'
  current?: string
  version?: string
  notes?: string
  done?: number
  total?: number | null
  error?: string
}

// События ядра: update — сундук изменился; peers — сколько устройств на связи; stopped — ядро закрылось
export type CoreEvent = { event: 'update'; data: VaultInfo } | { event: 'peers'; data: number } | { event: 'stopped' } | { event: 'ready' }
