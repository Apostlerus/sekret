// Мост к ядру и окну Tauri. Остальной код окна про Tauri не знает: он зовёт api.* отсюда.
//
// В приложении запросы идут в Tauri: core_call — в ядро (core/main.js), остальное — в Rust (src-tauri/src).
// На витрине UI kit (kit.html, обычный браузер) Tauri нет: там стоит образец (sample.ts) — setBackend.
import type {
  CoreEvent,
  CoreStatus,
  Entry,
  HotkeyStatus,
  EntryVersion,
  ImportFile,
  InviteCode,
  JoinRequest,
  Label,
  Elsewhere,
  Member,
  NewEntry,
  OwnDevice,
  Role,
  Scope,
  UnlockResult,
  UpdateStatus,
  VaultInfo
} from './types'
import { tr } from '@/shared/i18n'

export interface Backend {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>
  listen<T>(event: string, handler: (payload: T) => void): Promise<() => void>
}

let backend: Backend | null = null

export function setBackend(next: Backend) {
  backend = next
}

async function current(): Promise<Backend> {
  if (backend) return backend
  const [{ invoke }, { listen }] = await Promise.all([import('@tauri-apps/api/core'), import('@tauri-apps/api/event')])
  backend = {
    // Ошибки ядра и программы — по-русски: здесь они становятся текстом на языке окна
    invoke: (command, args) =>
      invoke<never>(command, args).catch((e) => {
        throw tr(String(e).replace(/^Error: /, ''))
      }),
    listen: (event, handler) => listen(event, (e) => handler(e.payload as never))
  }
  return backend
}

const call = async <T>(method: string, params?: unknown) => (await current()).invoke<T>('core_call', { method, params })

export const api = {
  // Ядро
  status: () => call<CoreStatus>('status'),
  // Новый сундук (без invite) или вход по приглашению; pin — пин-код этого устройства
  // name — как устройство увидят другие: «Мария, ноутбук»
  // words — 24 слова листа восстановления вместо приглашения
  open: (params: { pin: string; invite?: string; words?: string; name?: string }) => call<VaultInfo>('open', params),
  // Сундук до пин-кода: задать пин-код
  setPin: (pin: string) => call<VaultInfo>('setPin', { pin }),
  unlock: (pin: string) => call<UnlockResult>('unlock', { pin }),
  // Сменить пин-код этого устройства; неверный старый — { ok: false, left, wait }
  changePin: (old: string, pin: string) => call<{ ok: true } | { ok: false; left?: number; wait?: number }>('changePin', { old, pin }),
  lock: () => call<boolean>('lock'),
  // «Забыли пин-код»: стереть сундук с устройства
  reset: () => call<boolean>('reset'),
  info: () => call<VaultInfo>('info'),
  list: () => call<Entry[]>('list'),
  put: (entry: NewEntry) => call<string>('put', entry),
  // Корзина. purge — навсегда, пока только для личных записей
  trash: (entry: Pick<Entry, 'id' | 'scope'>) => call<boolean>('trash', { id: entry.id, scope: entry.scope }),
  restore: (entry: Pick<Entry, 'id' | 'scope'>) => call<boolean>('restore', { id: entry.id, scope: entry.scope }),
  purge: (entry: Pick<Entry, 'id' | 'scope'>) => call<boolean>('purge', { id: entry.id, scope: entry.scope }),
  // В избранное и из него: видно только вам, на всех ваших компьютерах
  star: (id: string, on: boolean) => call<boolean>('star', { id, on }),
  // История: версии от новой к старой; вернуть прежнюю — она станет новой версией
  history: (entry: Pick<Entry, 'id' | 'scope'>) => call<EntryVersion[]>('history', { id: entry.id, scope: entry.scope }),
  putBack: (entry: Pick<Entry, 'id' | 'scope'>, version: number) => call<string>('putBack', { id: entry.id, scope: entry.scope, version }),
  // Перекрытые правки посмотрели, оставляем как есть
  clashDone: (entry: Pick<Entry, 'id' | 'scope'>, edits: string[]) => call<boolean>('clashDone', { id: entry.id, scope: entry.scope, edits }),
  // В другой сундук или в личные: здесь — в корзину, там — новая запись без прежних версий
  move: (entry: Pick<Entry, 'id' | 'scope'>, to: Scope) => call<string>('move', { id: entry.id, scope: entry.scope, to }),
  // Сундуки: создать, войти в чужой, назвать (админ), убрать со своих компьютеров
  vaultCreate: (title: string) => call<Scope>('vaultCreate', { title }),
  vaultJoin: (by: { invite: string } | { words: string }, name: string) => call<Scope>('vaultJoin', { ...by, name }),
  vaultName: (scope: Scope, title: string) => call<boolean>('vaultName', { scope, title }),
  vaultRemove: (scope: Scope) => call<boolean>('vaultRemove', { scope }),
  // Роли и вход; scope — в каком сундуке
  invite: (scope: Scope, role: Role) => call<InviteCode>('invite', { scope, role }),
  requests: () => call<JoinRequest[]>('requests'),
  admit: (key: string) => call<boolean>('admit', { key }),
  refuse: (key: string) => call<boolean>('refuse', { key }),
  members: (scope: Scope) => call<Member[]>('members', { scope }),
  setRole: (scope: Scope, key: string, role: Role) => call<boolean>('setRole', { scope, key, role }),
  setName: (name: string) => call<boolean>('setName', { name }),
  // Права админа: срок молчания (0 — не передавать), заявка помощника, подтверждение через 14 дней, лист восстановления
  setHandover: (scope: Scope, months: number) => call<boolean>('setHandover', { scope, months }),
  claim: (scope: Scope) => call<boolean>('claim', { scope }),
  confirmClaim: (scope: Scope) => call<{ moved: number; left: string[] }>('confirmClaim', { scope }),
  createSheet: (scope: Scope) => call<{ words: string[] }>('createSheet', { scope }),
  labels: () => call<Label[]>('labels'),
  // Создать (без id) или переименовать метку
  labelPut: (label: { scope: Scope; id?: string; name: string }) => call<string>('labelPut', label),
  labelDel: (label: { scope: Scope; id: string }) => call<boolean>('labelDel', label),
  // Отозвать устройство: сундук переезжает без него. moved — сколько устройств получили новый ключ, left — кто без него
  // all — все устройства этого человека; also — из каких ещё сундуков, done и failed — их названия
  revoke: (scope: Scope, key: string, all = false, also: { scope: Scope; key: string }[] = []) =>
    call<{ moved: number; left: string[]; done: string[]; failed: string[] }>('revoke', { scope, key, all, also }),
  // Этот же человек в остальных сундуках
  elsewhere: (scope: Scope, key: string) => call<Elsewhere>('elsewhere', { scope, key }),
  // Войти заново по новому приглашению после отзыва
  rejoin: (scope: Scope, invite: string, name: string) => call<VaultInfo>('rejoin', { scope, invite, name }),

  // Свои устройства (core/own.js). deviceRevoke: done — из каких сундуков отозвано, ask — из каких отзовёт
  // админ или помощник (названия)
  devices: () => call<OwnDevice[]>('devices'),
  deviceInvite: () => call<{ code: string; expires: number }>('deviceInvite'),
  deviceRevoke: (key: string) => call<{ done: string[]; ask: string[] }>('deviceRevoke', { key }),
  deviceJoin: (code: string) => call<boolean>('deviceJoin', { code }),
  deviceJoinCancel: () => call<boolean>('deviceJoinCancel'),
  personalRenew: () => call<boolean>('personalRenew'),

  // Копия в файл и загрузка из файла. importRead без пароля для нашей копии отвечает { needPassword }
  exportCopy: (scopes: Scope[], password: string) => call<{ text: string; count: number }>('exportCopy', { scopes, password }),
  importRead: (text: string, password?: string) => call<ImportFile | { needPassword: true }>('importRead', { text, password }),
  importPut: (items: number[], scope: Scope) => call<{ count: number }>('importPut', { items, scope }),
  importDrop: () => call<boolean>('importDrop'),

  // Окно
  // Сохранить копию: место выбирают в диалоге системы. null — передумали
  saveCopy: async (name: string, text: string) => (await current()).invoke<string | null>('save_copy', { name, text }),
  // Сайт записи — в браузере системы (только http и https, проверяет и Rust)
  openSite: async (url: string) => (await current()).invoke<void>('open_site', { url }),
  // Пароль в буфер: помечен секретным, стирается сам через seconds секунд
  copySecret: async (text: string, seconds: number) => (await current()).invoke<void>('copy_secret', { text, seconds }),
  // Вырастить окно под содержимое: точки страницы, не больше экрана
  compactWindow: async (width: number, height: number) => (await current()).invoke<void>('compact_window', { width, height }),
  fitWindow: async (width: number, height: number) => (await current()).invoke<void>('fit_window', { width, height }),
  // Клавиши, которые открывают окно из любого места: key пусто — выключено; error — их заняла другая программа;
  // can: false — система такого не даёт (Wayland)
  hotkeyStatus: async () => (await current()).invoke<HotkeyStatus>('hotkey_status'),
  hotkeySet: async (key: string) => (await current()).invoke<HotkeyStatus>('hotkey_set', { key }),
  // Крестик убирает окно в трей (on); can: false — трея в системе нет
  trayStatus: async () => (await current()).invoke<{ on: boolean; can: boolean }>('tray_status'),
  traySet: async (on: boolean) => (await current()).invoke<void>('tray_set', { on }),
  // Язык меню значка и заголовка окна
  setLang: async (lang: 'ru' | 'en') => (await current()).invoke<void>('set_lang', { lang }),
  traySkin: async (skin: string) => (await current()).invoke<void>('tray_skin', { skin }),
  // Цвет системной шапки окна и текста на ней, #rrggbb (видно в Windows 11), и цвет окна, пока страница не загрузилась
  windowFrame: async (caption: string, text: string, back: string) => (await current()).invoke<void>('window_frame', { caption, text, back }),
  // Уйти с экрана, не запирая сундук: вперёд выйдет программа, из которой окно позвали
  leaveWindow: async () => (await current()).invoke<void>('leave_window'),
  uptimeMs: async () => (await current()).invoke<number>('uptime_ms'),
  updateStatus: async () => (await current()).invoke<UpdateStatus>('update_status'),
  // Проверить сейчас, не дожидаясь таймера (раз в 15 минут)
  updateCheck: async () => (await current()).invoke<UpdateStatus>('update_check'),
  updateNow: async () => (await current()).invoke<void>('update_now'),

  onCore: async (handler: (event: CoreEvent) => void) => (await current()).listen<CoreEvent>('core-event', handler),
  // Окно убрали в трей: сундук пора запереть
  onTrayHidden: async (handler: () => void) => (await current()).listen<null>('tray-hidden', handler),
  // Нажали общие клавиши. called: true — окно позвали из другой программы, false — оно и так было впереди
  // Окно убрали с экрана (true) или показали снова
  onAway: async (handler: (away: boolean) => void) => (await current()).listen<boolean>('window-away', handler),
  onHotkey: async (handler: (called: boolean) => void) => (await current()).listen<boolean>('hotkey', handler),
  onUpdate: async (handler: (status: UpdateStatus) => void) => (await current()).listen<UpdateStatus>('update', handler)
}
