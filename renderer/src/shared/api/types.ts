// Что отдаёт ядро (core/main.js) и окно Tauri (src-tauri/src). Имена полей — как в ядре.

// Где лежит запись: 'personal' — личные, 'shared' — первый сундук, 'v…' — остальные сундуки (core/vaults.js)
export type Scope = string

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
  // Свои вкладки, в которых лежит запись (id вкладок; как метки — может быть в нескольких)
  tabs: string[]
  // В корзине: когда (часы удалившего) и кто; null — не в корзине
  trashed: { at: number; by: string } | null
  version: number
  by: string
  // Когда и кто записал эту версию; back — это возврат прежней версии. У записей до 0.0.20 ничего из этого нет
  at?: number
  who?: string
  back?: number
  scope: Scope
  // Запись, которую мог видеть отозванный: todo — пароль ещё не сменили, done — сменили; null — не из списка
  change?: 'todo' | 'done' | null
  // Какая это правка: возвращают ядру в over, когда сохраняют изменения
  edit?: string
  // Правки, которые перекрыла другая, сделанная в то же время. Пусто — всё в порядке
  lost?: { edit: string; version: number; who: string }[]
  // Моё избранное
  star?: boolean
}

// Версия записи в истории: от новой к старой, первая — нынешняя
export type EntryVersion = Pick<Entry, 'id' | 'title' | 'site' | 'login' | 'password' | 'note' | 'fields' | 'version' | 'by' | 'at' | 'who' | 'back'>

export interface NewEntry {
  id?: string
  scope: Scope
  title?: string
  site: string
  login: string
  password: string
  note: string
  fields: Field[]
  tabs?: string[]
  // Правка, которую видел человек, когда открыл форму (Entry.edit)
  over?: string
}

// Своя вкладка: общая (видна команде, меняют админ и помощник) или личная (видна только вам)
export interface VaultTab {
  id: string
  name: string
  order: number
  scope: Scope
}

// Среда: прод, стейдж, тест или своя. Устроена как вкладка, метка записи — в том же поле tabs
export type Env = VaultTab

// Что показать при запуске: есть ли сундук, задан ли пин-код, введён ли. wait — мс до следующей попытки
export interface CoreStatus {
  exists: boolean
  pin: boolean
  unlocked: boolean
  wait: number
  // Сундук привязан к ключу из хранилища ключей системы: копию папки не открыть без этого компьютера
  device: boolean
  // Сколько знаков в пин-коде: после последнего окно проверяет его само. 0 — неизвестно, ждём «Открыть»
  size: number
}

// Ввод пин-кода: вошли или нет; left — попыток до следующей ступени паузы, wait — мс паузы перед следующей попыткой
export type UnlockResult = { ok: true; info: VaultInfo } | { ok: false; left?: number; wait?: number }

// Роль в общем сундуке: админ, помощник, участник, только просмотр
// helper2 — второй помощник: права участника, но может принять права админа, когда молчат и админ, и помощник
export type Role = 'admin' | 'helper' | 'helper2' | 'member' | 'viewer'

// Права админа: передача после молчания и лист восстановления
export interface AdminState {
  // Срок молчания админа в месяцах; 0 — права не передаются
  months: number
  devices: number
  // Заявка на права админа. readyAt — когда её можно подтвердить; ahead — часы заявителя спешат
  claim: { name: string; mine: boolean; at: number; readyAt: number; ready: boolean; witness: boolean; ahead: boolean } | null
  canClaim: boolean
  // Лист восстановления сделан
  sheet: boolean
  // Права перешли после молчания, а помощник ещё не назначен
  needHelper: boolean
  // Права восстановлены по листу, а прежнее устройство админа ещё в сундуке; oldMe — это оно
  recovered: { key: string; name: string; oldName: string; oldMe: boolean } | null
}

// Состояние сундука. waiting — вход по приглашению: ждём, пока пустят (name — как представились,
// rejected — почему не пустили); role — роль этого устройства
export interface VaultInfo {
  waiting: boolean
  // Название сундука; пусто — не называли
  title?: string
  // Ждём входа заново после отзыва: остальное на этом компьютере уже открыто
  again?: boolean
  // Все сундуки этого компьютера, первый — первым. Поля выше — о первом
  vaults?: VaultSummary[]
  name?: string
  rejected?: string | null
  // Ждём не «Пустить», а любого участника в сети: вход по листу восстановления
  recovering?: boolean
  writable: boolean
  role: Role | null
  peers: number
  length: number
  accepted?: boolean
  // Доступ к общему сундуку отозван (revoked) или сундук переехал без ключа для этого устройства (orphan):
  // общий сундук стёрт, личные записи на месте, войти — по новому приглашению
  revoked?: boolean
  orphan?: boolean
  // Кого отозвали при последнем переезде: для «Что сменить»
  changeAfter?: string[]
  // Переезд в новую базу ещё идёт на этом устройстве
  moving?: boolean
  admin?: AdminState
  // Вход по коду своего устройства: сначала приходят личные записи (mine.waiting), потом общий сундук
  own?: boolean
  mine?: OwnState
}

// Один сундук. broken — не открылся при запуске
export type VaultSummary = VaultInfo & { scope: Scope; broken?: boolean }

// Личная база и связь со своими устройствами (core/own.js)
export interface OwnState {
  waiting: boolean
  rejected: string | null
  // Этот компьютер отключили от своих (revoked) или личные записи переехали без него (orphan): здесь они стёрты
  revoked: boolean
  orphan: boolean
  // Этот компьютер просится к другому вашему
  joining: { name: string; rejected: string | null; waiting: boolean } | null
}

// Своё устройство: inShared — есть ли оно в первом сундуке, missing — названия остальных, которых на нём ещё нет
export interface OwnDevice {
  key: string
  name: string
  me: boolean
  moving: boolean
  inShared: boolean
  missing: string[]
}

// Что нашлось в файле для загрузки (core/transfer.js). Паролей здесь нет: они ждут в ядре
export interface ImportItem {
  i: number
  site: string
  login: string
  note: string
  // Раздел копии (номер в parts); у CSV его нет
  part: number | null
  // В каких разделах такая запись уже есть
  dup: Scope[]
  // Слишком длинная: обрежется
  cut: boolean
}
export interface ImportFile {
  // 'copy' — наша копия, иначе название программы или 'CSV'
  source: string
  at: number | null
  // Пустых строк пропущено
  empty: number
  // Разделы копии: scope — куда пойдут записи, null — такого сундука здесь нет, выбирает человек
  parts: { title: string; scope: Scope | null }[]
  items: ImportItem[]
}

// Участник сундука: одно устройство. me — это устройство
export interface Member {
  key: string
  role: Role
  name: string
  me: boolean
  // Чьё устройство: у устройств одного человека person одинаковый
  person?: string
  // Устройство прежней базы, ещё не переехавшее после отзыва: примут, когда появится в сети
  moving?: boolean
}

// Тот же человек в остальных сундуках. sure — узнан по знаку, а не только по имени; may — могу ли я его там отозвать:
// role — отзывает админ. unsure — сундуки, где людей без знака не узнать
export interface Elsewhere {
  found: { scope: Scope; title: string; key: string; name: string; sure: boolean; may: 'yes' | 'role' }[]
  unsure: string[]
}

// Заявка на вход: кто просится и с какой ролью из приглашения
export interface JoinRequest {
  key: string
  name: string
  role: Role
  // Просится своё устройство в личные записи, а не человек в сундук
  own?: boolean
  // В какой сундук
  scope?: Scope
}

// Одноразовый код приглашения; expires — до какого времени (мс)
export interface InviteCode {
  code: string
  role: Role
  expires: number
}

// Клавиши, открывающие окно (src-tauri/src/hotkey.rs)
export interface HotkeyStatus {
  key: string
  can: boolean
  error: string | null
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
  // Проверка не дошла до GitHub (нет сети)
  checkError?: string
}

// События ядра: update — сундук изменился; peers — сколько устройств на связи; stopped — ядро закрылось
export type CoreEvent =
  | { event: 'update'; data: VaultInfo | null }
  | { event: 'requests'; data: JoinRequest[] }
  | { event: 'peers'; data: { scope: Scope; peers: number } }
  | { event: 'stopped' }
  | { event: 'ready' }
