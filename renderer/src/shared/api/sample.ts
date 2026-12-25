// Ядро-образец для витрины UI kit: те же запросы, что у настоящего, данные в памяти страницы.
// В приложение не попадает: его подключает только app/kit.tsx.
import type { Backend } from './bridge'
import type { Entry, JoinRequest, Label, Member, NewEntry, OwnDevice, OwnState, Role, Scope, UpdateStatus, VaultInfo } from './types'

const entryName = (e: Entry) => (e.site || e.title || e.login).replace(/^https?:\/\/(www\.)?/i, '').toLowerCase()

const entries: Entry[] = [
  {
    id: 'a1',
    scope: 'shared',
    title: 'Почта бухгалтерии',
    site: 'mail.example.com',
    login: 'buh@example.com',
    password: 'odin-dva-tri',
    note: 'Платит Ольга, карта на конце 4417',
    fields: [],
    tabs: [],
    trashed: null,
    version: 3,
    by: '3799c76d',
    who: 'Ольга, ноутбук',
    lost: [{ edit: '1', version: 2, who: 'Владимир, ПК' }]
  },
  {
    id: 'a2',
    scope: 'shared',
    title: 'Хостинг',
    site: 'panel.hosting.example',
    login: 'admin',
    password: 'Tr0ub4dor&3',
    note: '',
    fields: [],
    tabs: [],
    trashed: null,
    version: 1,
    by: '3bf93056'
  },
  {
    id: 'a3',
    scope: 'shared',
    title: 'Wi-Fi офис',
    site: 'Офис-5G',
    login: '',
    password: 'kofe-i-pechenki',
    note: '',
    fields: [],
    tabs: [],
    trashed: null,
    version: 2,
    by: '3799c76d'
  },
  {
    id: 'a4',
    scope: 'personal',
    title: 'Мой банк',
    site: 'bank.example.com',
    login: 'vladimir',
    password: 'lichnyi',
    note: '',
    fields: [],
    tabs: [],
    trashed: null,
    version: 1,
    by: 'c95c9058'
  },
  {
    id: 'a6',
    scope: 'shared',
    title: 'api-cloud',
    site: 'api-cloud.ru',
    login: 'ocenka@example.com',
    password: 'kabinet-parol',
    note: '',
    fields: [
      { name: 'Токен', value: 'ac_7f3e9b2d41c8a6e05f1b', secret: true },
      { name: 'Тариф', value: 'Росреестр, 0,35 ₽ за объект', secret: false }
    ],
    tabs: [],
    trashed: null,
    version: 2,
    by: '3bf93056'
  },
  {
    id: 'a5',
    scope: 'shared',
    title: 'Сервер базы',
    site: 'db.example.com:22',
    login: 'deploy',
    password: 'ssh-key-tozhe-mozhno',
    note: '',
    fields: [],
    tabs: [],
    trashed: null,
    version: 4,
    by: '3bf93056'
  }
]

entries.push({
  id: 'a7',
  scope: 'shared',
  title: '',
  site: 'Wi-Fi старый офис',
  login: '',
  password: 'staryi-wifi-2024',
  note: 'Офис на Ленина, съехали в ноябре',
  fields: [],
  tabs: [],
  trashed: { at: Date.parse('2026-12-10T12:00:00'), by: '3799c76d' },
  version: 5,
  by: '3799c76d'
})

// Пин-код образца; меняется «Сменить пин-код» в настройках
let samplePin = '000000'

const mine: OwnState = { waiting: false, rejected: null, revoked: false, orphan: false, joining: null }
const info: VaultInfo = {
  waiting: false,
  writable: true,
  role: 'admin',
  peers: 2,
  length: 42,
  accepted: true,
  mine: { ...mine, revoked: location.search.includes('mineoff') },
  admin: { months: 6, devices: 4, claim: null, canClaim: false, sheet: false, needHelper: false, recovered: null }
}
// Образец для полос о правах админа: kit.html?app&handover=claim|mine|ready|can|helper|recovered|old
const DAYS = 86400000
const demo = new URLSearchParams(location.search).get('handover')
const claimOf = (mine: boolean, ago: number, witness = false) => ({
  name: 'Ольга, ноутбук',
  mine,
  at: Date.now() - ago * DAYS,
  readyAt: Date.now() + (14 - ago) * DAYS,
  ready: ago >= 14,
  witness,
  ahead: false
})
const recoveredOf = (oldMe: boolean) => ({ key: 'k9', name: 'Владимир, новый ПК', oldName: 'Владимир, ноутбук', oldMe })
if (demo)
  Object.assign(info.admin!, {
    claim: demo === 'claim' ? { ...claimOf(false, 2), ahead: true } : demo === 'mine' ? claimOf(true, 2) : demo === 'ready' ? claimOf(true, 15, true) : null,
    canClaim: demo === 'can',
    needHelper: demo === 'helper',
    recovered: demo === 'recovered' || demo === 'old' ? recoveredOf(demo === 'old') : null
  })

// Несколько сундуков: kit.html?app&one — один; &off — «Семья» отозвана
const solo = location.search.includes('one')
info.vaults = [
  { ...info, scope: 'shared', title: solo ? '' : 'Команда' },
  ...(solo
    ? []
    : [
        { ...info, scope: 'vprod', title: 'Прод', role: 'viewer' as Role, peers: 1, length: 12 },
        { ...info, scope: 'vfam', title: 'Семья', peers: 0, length: 5, revoked: location.search.includes('off') }
      ])
]
if (!solo)
  for (const [id, scope, site] of [
    ['v1', 'vprod', 'db.prod.example:5432'],
    ['v2', 'vprod', 'console.cloud.example'],
    ['v3', 'vfam', 'gosuslugi.ru']
  ])
    entries.push({
      id,
      scope,
      title: '',
      site,
      login: 'root',
      password: 'ochen-tayno-' + id,
      note: '',
      fields: [],
      tabs: [],
      trashed: null,
      version: 1,
      by: '3799c76d'
    })

entries[0].tabs = ['buh']
entries[0].star = true
entries[0].fields = [{ name: 'Код 2FA', value: 'otpauth://totp/?secret=JBSWY3DPEHPK3PXP', secret: true }]
const labels: Label[] = [
  ...(['shared', 'vprod', 'vfam', 'personal'] as Scope[]).flatMap((scope) => [
    { id: 'envprod', name: 'Прод', order: 1, scope },
    { id: 'envstage', name: 'Стейдж', order: 2, scope },
    { id: 'envtest', name: 'Тест', order: 3, scope }
  ]),
  { id: 'srv', name: 'Сервера', order: 4, scope: 'shared' },
  { id: 'buh', name: 'Бухгалтерия', order: 5, scope: 'shared' }
]
entries[1].tabs = ['envprod']
entries[2].tabs = ['envstage']
entries[3].tabs = ['srv', 'envprod']

const members: Member[] = [
  { key: 'k1', role: 'admin', name: 'Владимир, ПК', me: true },
  { key: 'k2', role: 'helper', name: 'Ольга, ноутбук', me: false },
  { key: 'k3', role: 'member', name: 'Иван, офис', me: false },
  { key: 'k6', role: 'member', name: 'Иван, дом', me: false, person: 'k3' },
  { key: 'k4', role: 'viewer', name: 'Подрядчик', me: false }
]
const requests: JoinRequest[] = [
  { key: 'k5', name: 'Мария, ноутбук', role: 'member', scope: 'shared' },
  ...(location.search.includes('owndevice') ? [{ key: 'd3', name: 'Владимир, дача', role: 'admin' as Role, own: true }] : [])
]
const devices: OwnDevice[] = [
  { key: 'd1', name: 'Владимир, ПК', me: true, moving: false, inShared: true, missing: [] },
  { key: 'd2', name: 'Владимир, ноутбук', me: false, moving: false, inShared: true, missing: ['Семья'] }
]

// &slow — ядро ещё грузится: видно экран загрузки и «Запускаем…» на кнопке
const started = location.search.includes('slow') ? new Promise((resolve) => setTimeout(resolve, 4000)) : undefined

export function sampleBackend(
  update: UpdateStatus = {
    state: 'available',
    current: '0.0.4',
    version: '0.1.0',
    notes:
      'Окно теперь ровно под список, без пустоты внизу. Настройки разложены по вкладкам. В форме записи подписи видны и у заполненных полей. Кнопки «Отозвать доступ» больше не кричат красным.',
    notesEn: 'The window now fits the list exactly. Settings are split into tabs. Entry forms keep their field names visible.'
  }
): Backend {
  // kit.html?app&new — первый запуск: сундука ещё нет
  let fresh = location.search.includes('new')
  return {
    async invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
      if (command === 'uptime_ms') return 640 as T
      if (command === 'open_site') {
        window.open(String(args?.url), '_blank', 'noopener')
        return undefined as T
      }
      if (command === 'copy_secret') {
        await navigator.clipboard.writeText(String(args?.text))
        return undefined as T
      }
      if (command === 'save_copy') return ('C:\\Users\\vladimir\\Documents\\' + String(args?.name)) as T
      if (command === 'update_status' || command === 'update_check') return update as T
      if (command === 'tray_status') return { on: true, can: true } as T
      if (command === 'tray_skin' || command === 'window_frame' || command === 'set_lang') return undefined as T
      if (command === 'hotkey_status') return { key: 'CmdOrCtrl+Alt+KeyP', can: true, error: null } as T
      if (command === 'hotkey_set') return { key: String(args?.key), can: true, error: null } as T
      if (command === 'update_now' || command === 'tray_set' || command === 'leave_window' || command === 'fit_window' || command === 'compact_window')
        return undefined as T
      if (command !== 'core_call') throw new Error('Нет такой команды: ' + command)
      await started
      const method = args?.method
      const params = args?.params as NewEntry | undefined
      switch (method) {
        // Образец: сундук есть, пин-код задан и введён; пин-код образца — 000000
        case 'status':
          return { exists: !fresh, pin: true, unlocked: true, wait: 0, device: !location.search.includes('nodevice'), size: samplePin.length } as T
        case 'unlock':
          return ((args?.params as { pin: string }).pin === samplePin ? { ok: true, info } : { ok: false, left: 9 }) as T
        case 'changePin': {
          const { old, pin } = args?.params as { old: string; pin: string }
          if (old !== samplePin) return { ok: false, left: 9 } as T
          samplePin = pin
          return { ok: true } as T
        }
        case 'reset':
          fresh = true
          return true as T
        case 'lock':
          return true as T
        case 'open': {
          const { invite, words, name } = args?.params as { invite?: string; words?: string; name: string }
          fresh = false
          if (invite) return { ...info, vaults: undefined, waiting: true, own: invite.startsWith('my-'), name } as T
          if (words) return { ...info, vaults: undefined, waiting: true, recovering: true, name } as T
          return info as T
        }
        case 'setPin':
        case 'info':
          return { ...info, vaults: info.vaults!.map((v) => ({ ...v, admin: info.admin })) } as T
        case 'list':
          return [...entries].sort((a, b) => Number(!!b.star) - Number(!!a.star) || entryName(a).localeCompare(entryName(b))) as T
        case 'move': {
          const { id, to } = args?.params as { id: string; to: Scope }
          const e = entries.find((x) => x.id === id)!
          entries.push({ ...e, id: 'm' + Date.now(), scope: to, version: 1, change: e.scope === 'personal' ? null : 'todo' })
          e.trashed = { at: Date.now(), by: 'c95c9058' }
          return id as T
        }
        case 'vaultCreate': {
          const scope = 'v' + Date.now()
          info.vaults!.push({ ...info, vaults: undefined, scope, title: (args?.params as { title: string }).title })
          return scope as T
        }
        case 'vaultJoin': {
          info.vaults!.push({ ...info, vaults: undefined, scope: 'v' + Date.now(), title: '', waiting: true, name: 'Владимир, ПК' })
          return 'v' as T
        }
        case 'vaultName': {
          const { scope, title } = args?.params as { scope: Scope; title: string }
          info.vaults!.find((v) => v.scope === scope)!.title = title
          return true as T
        }
        case 'vaultRemove':
          info.vaults = info.vaults!.filter((v) => v.scope !== (args?.params as { scope: Scope }).scope)
          return true as T
        case 'star': {
          const { id, on } = args?.params as { id: string; on: boolean }
          const e = entries.find((x) => x.id === id)
          if (e) e.star = on
          return true as T
        }
        case 'exportCopy':
          return { text: '{"sekret":"copy"}', count: entries.length } as T
        // Образец: любой файл на { — копия (пароль любой), остальное — выгрузка Chrome
        case 'importRead': {
          const { text, password } = args?.params as { text: string; password?: string }
          const copy = text.startsWith('{')
          if (copy && !password) return { needPassword: true } as T
          const names = [
            'github.com',
            'mail.example.com',
            'ozon.ru',
            'очень-длинный-адрес-личного-кабинета.example.com/accounts/sign-in/index.html',
            'gosuslugi.ru'
          ]
          const items = [...names, ...Array.from({ length: 30 }, (_, n) => `site-${n + 1}.example.com`)].map((site, i) => ({
            i,
            site,
            login: i % 4 === 3 ? '' : 'vladimir@example.com',
            note: i === 0 ? 'Рабочий' : '',
            part: copy ? i % 3 : null,
            dup: i === 1 ? ['personal', 'shared'] : [],
            cut: i === 4
          }))
          return {
            source: copy ? 'copy' : 'Chrome',
            at: copy ? Date.now() - 3 * DAYS : null,
            empty: 2,
            parts: copy
              ? [
                  { title: '', scope: 'personal' },
                  { title: 'Команда', scope: 'shared' },
                  { title: 'Дача', scope: null }
                ]
              : [],
            items
          } as T
        }
        case 'importPut':
          return { count: (args?.params as { items: number[] }).items.length } as T
        case 'importDrop':
          return true as T
        case 'invite':
          return { code: 'yry' + 'x8k3qm1n'.repeat(13), role: (args?.params as { role: Role }).role, expires: Date.now() + 86400000 } as T
        case 'requests':
          return [...requests] as T
        case 'admit':
        case 'refuse': {
          const { key } = args?.params as { key: string }
          const i = requests.findIndex((r) => r.key === key)
          if (i >= 0) {
            const [r] = requests.splice(i, 1)
            if (method === 'admit' && r.own) devices.push({ key: r.key, name: r.name, me: false, moving: false, inShared: false, missing: [] })
            else if (method === 'admit') members.push({ key: r.key, role: r.role, name: r.name, me: false })
          }
          return true as T
        }
        case 'members':
          return members.map((m) => ({ person: m.key, ...m })) as T
        case 'devices':
          return devices.map((d) => ({ ...d })) as T
        case 'deviceInvite':
          return { code: 'my-yry' + 'x8k3qm1n'.repeat(13), expires: Date.now() + 86400000 } as T
        case 'deviceRevoke': {
          const i = devices.findIndex((d) => d.key === (args?.params as { key: string }).key)
          if (i >= 0) devices.splice(i, 1)
          return { done: ['Команда'], ask: [] } as T
        }
        case 'deviceJoin':
          info.mine = { ...mine, joining: { name: 'Владимир, ПК', rejected: null, waiting: true } }
          return true as T
        case 'deviceJoinCancel':
        case 'personalRenew':
          info.mine = { ...mine }
          return true as T
        case 'setRole': {
          const { key, role } = args?.params as { key: string; role: Role }
          if (role === 'helper' || role === 'helper2') members.forEach((m) => m.role === role && (m.role = 'member'))
          const m = members.find((x) => x.key === key)
          if (m) m.role = role
          return true as T
        }
        case 'setHandover':
          info.admin!.months = (args?.params as { months: number }).months
          return true as T
        case 'claim':
          Object.assign(info.admin!, { canClaim: false, claim: claimOf(true, 0) })
          return true as T
        case 'confirmClaim':
          Object.assign(info.admin!, { claim: null, needHelper: true })
          return { moved: 2, left: [] } as T
        case 'createSheet':
          info.admin!.sheet = true
          return {
            words:
              'абзац абонент абсурд авангард авария август авиация автор молекула молния молодой молчать момент монета монитор монолог аэропорт вывод пускать гвоздь берег ветер город дерево'.split(
                ' '
              )
          } as T
        case 'labels':
          return labels.map((t) => ({ ...t })) as T
        case 'labelPut': {
          const t = args?.params as { scope: Scope; id?: string; name: string }
          const same = labels.find((x) => x.scope === t.scope && x.name.toLowerCase() === t.name.toLowerCase())
          if (same && same.id !== t.id) throw new Error('Такая метка уже есть')
          const prev = t.id ? labels.find((x) => x.id === t.id && x.scope === t.scope) : undefined
          if (prev) prev.name = t.name
          else labels.push({ id: 't' + Date.now(), name: t.name, order: labels.length + 1, scope: t.scope })
          return (t.id ?? 'new') as T
        }
        case 'labelDel': {
          const t = args?.params as { scope: Scope; id: string }
          const i = labels.findIndex((x) => x.id === t.id && x.scope === t.scope)
          if (i >= 0) labels.splice(i, 1)
          return true as T
        }
        // Отзыв в образце: устройство уходит, общие записи попадают в «Что сменить»
        case 'revoke': {
          const { key, all } = args?.params as { key: string; all: boolean }
          const m = members.find((x) => x.key === key)
          if (!m) throw new Error('Такого устройства в сундуке нет')
          const person = m.person ?? m.key
          for (const x of [...members]) if (x === m || (all && (x.person ?? x.key) === person)) members.splice(members.indexOf(x), 1)
          entries.forEach((e) => e.scope === (args?.params as { scope: Scope }).scope && (e.change = 'todo'))
          info.changeAfter = [m.name]
          return { moved: members.length - 1, left: [], done: [], failed: [] } as T
        }
        case 'elsewhere': {
          const name = members.find((x) => x.key === (args?.params as { key: string }).key)?.name ?? ''
          const at = (scope: string, title: string) => ({ scope, title, key: 'e' + scope, name, sure: true, may: 'yes' as const })
          return {
            found: [at('vprod', 'Прод'), { ...at('vfam', 'Семья'), sure: false }, { ...at('vbank', 'Банк'), may: 'role' }],
            unsure: ['Подрядчики']
          } as T
        }
        case 'setName': {
          const me = members.find((x) => x.me)
          if (me) me.name = (args?.params as { name: string }).name
          return true as T
        }
        case 'history': {
          const e = entries.find((x) => x.id === (args?.params as { id: string }).id)!
          const { trashed: _t, tabs: _tabs, scope: _s, change: _c, ...now } = e
          const hour = 3600000
          return (
            e.version < 2
              ? [now]
              : [
                  { ...now, at: Date.now() - hour, who: 'Ольга, ноутбук' },
                  { ...now, version: e.version - 1, password: 'prezhniy-parol', at: Date.now() - 50 * hour, who: 'Владимир, ПК' },
                  ...(e.version > 2 ? [{ ...now, version: 1, password: 'samyy-pervyy', login: 'old@example.com', note: '', fields: [], at: undefined }] : [])
                ]
          ) as T
        }
        case 'clashDone':
          entries.find((x) => x.id === (args?.params as { id: string }).id)!.lost = []
          return true as T
        case 'putBack': {
          const { id, version } = args?.params as { id: string; version: number }
          const e = entries.find((x) => x.id === id)!
          Object.assign(e, { lost: [], password: 'prezhniy-parol', back: version, version: e.version + 1, at: Date.now(), who: 'Владимир, ПК' })
          return id as T
        }
        case 'trash':
        case 'restore':
        case 'purge': {
          const { id } = args?.params as { id: string }
          const i = entries.findIndex((e) => e.id === id)
          if (i < 0) throw new Error('Нет записи')
          if (method === 'purge') entries.splice(i, 1)
          else
            Object.assign(entries[i], {
              trashed: method === 'trash' ? { at: Date.now(), by: 'c95c9058' } : null,
              version: entries[i].version + 1
            })
          return true as T
        }
        case 'put': {
          const p = params!
          const prev = entries.find((e) => e.id === p.id)
          if (prev)
            Object.assign(prev, p, {
              edit: String(Date.now()),
              version: prev.version + 1,
              change: prev.change && p.password !== prev.password ? 'done' : prev.change
            })
          else
            entries.push({
              ...p,
              title: p.title ?? '',
              id: String(Date.now()),
              fields: p.fields ?? [],
              tabs: p.tabs ?? [],
              trashed: null,
              version: 1,
              by: 'c95c9058'
            })
          return (p.id ?? 'new') as T
        }
      }
      throw new Error('Нет такого запроса: ' + String(method))
    },
    async listen() {
      return () => {}
    }
  }
}
