// Что отдаёт ядро (core/main.js) и окно Tauri (src-tauri/src). Имена полей — как в ядре.

export type Scope = 'shared' | 'personal'

// Своё поле записи сверх логина и пароля: токен, ключ API, заметка. secret — показывать точками
export interface Field {
  name: string
  value: string
  secret: boolean
}

// Запись сундука. by — первые 8 знаков журнала того, кто поменял запись последним.
// title — название у записей до 0.1.0; новые записи его не задают, в списке запись видна по сайту
export interface Entry {
  id: string
  title: string
  site: string
  login: string
  password: string
  note: string
  fields: Field[]
  // В корзине: когда (часы удалившего) и кто; null — не в корзине
  trashed: { at: number; by: string } | null
  version: number
  by: string
  scope: Scope
}

export interface NewEntry {
  id?: string
  scope: Scope
  title?: string
  site: string
  login: string
  password: string
  note: string
  fields: Field[]
}

// Что показать при запуске: есть ли сундук, задан ли пин-код, введён ли. wait — мс до следующей попытки
export interface CoreStatus {
  exists: boolean
  pin: boolean
  unlocked: boolean
  wait: number
}

// Ввод пин-кода: вошли или нет; left — сколько попыток до паузы, wait — мс паузы
export type UnlockResult = { ok: true; info: VaultInfo } | { ok: false; left?: number; wait?: number }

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
