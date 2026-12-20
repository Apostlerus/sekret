// Копия в файл и загрузка из файла.
//
// Копия (.sekret) — JSON { sekret: 'copy', v: 1, salt, ops, mem, box }: записи и вкладки, зашифрованные ключом из пароля
// копии (Argon2id, 256 МБ). Ключей сундука и пин-кода в ней нет: это записи, а не доступ к команде, и открывается она на
// любом компьютере.
//
// Загрузка: такая копия или CSV из браузеров и других менеджеров. Формат узнаём по заголовкам столбцов. Что не легло в
// сайт, логин, пароль и комментарий, становится своим полем записи, чтобы ничего не потерялось молча.
const sodium = require('sodium-native')
const b4a = require('b4a')

const OPS = 3
const MEM = 256 * 1024 * 1024
const MIN_PASSWORD = 12
// Чужой файл не должен заставить ядро занять всю память
const MAX_OPS = 10
const MAX_MEM = 1024 * 1024 * 1024
const MAX_FIELDS = 32
const MAX_VALUE = 10000

function derive(password, salt, ops, mem) {
  const key = b4a.alloc(sodium.crypto_secretbox_KEYBYTES)
  sodium.crypto_pwhash(key, b4a.from(password.normalize('NFC')), salt, ops, mem, sodium.crypto_pwhash_ALG_ARGON2ID13)
  return key
}

function sealCopy(data, password) {
  if (typeof password !== 'string' || [...password].length < MIN_PASSWORD) throw new Error(`Пароль копии — не меньше ${MIN_PASSWORD} знаков`)
  const salt = b4a.alloc(sodium.crypto_pwhash_SALTBYTES)
  sodium.randombytes_buf(salt)
  const plain = b4a.from(JSON.stringify(data))
  const box = b4a.alloc(sodium.crypto_secretbox_NONCEBYTES + plain.byteLength + sodium.crypto_secretbox_MACBYTES)
  const nonce = box.subarray(0, sodium.crypto_secretbox_NONCEBYTES)
  sodium.randombytes_buf(nonce)
  sodium.crypto_secretbox_easy(box.subarray(nonce.byteLength), plain, nonce, derive(password, salt, OPS, MEM))
  return JSON.stringify({ sekret: 'copy', v: 1, salt: b4a.toString(salt, 'hex'), ops: OPS, mem: MEM, box: b4a.toString(box, 'base64') })
}

// Наша ли это копия: разобранный файл или null
function copyOf(text) {
  if (!text.trimStart().startsWith('{')) return null
  try {
    const file = JSON.parse(text)
    return file && file.sekret === 'copy' ? file : null
  } catch {
    return null
  }
}

// Записи из копии; null — пароль не тот (или файл испорчен: отличить нельзя)
function openCopy(file, password) {
  if (file.v !== 1) throw new Error('Копия сделана более новой Секретницей: обновите программу')
  const salt = b4a.from(String(file.salt || ''), 'hex')
  const box = b4a.from(String(file.box || ''), 'base64')
  const { ops, mem } = file
  const broken =
    salt.byteLength !== sodium.crypto_pwhash_SALTBYTES ||
    box.byteLength < sodium.crypto_secretbox_NONCEBYTES + sodium.crypto_secretbox_MACBYTES ||
    !(Number.isInteger(ops) && ops >= 1 && ops <= MAX_OPS) ||
    !(Number.isInteger(mem) && mem >= sodium.crypto_pwhash_MEMLIMIT_MIN && mem <= MAX_MEM)
  if (broken) throw new Error('Файл копии повреждён')
  const nonce = box.subarray(0, sodium.crypto_secretbox_NONCEBYTES)
  const sealed = box.subarray(nonce.byteLength)
  const plain = b4a.alloc(sealed.byteLength - sodium.crypto_secretbox_MACBYTES)
  if (!sodium.crypto_secretbox_open_easy(plain, sealed, nonce, derive(String(password || ''), salt, ops, mem))) return null
  return JSON.parse(b4a.toString(plain))
}

// CSV по RFC 4180: кавычки, переводы строк внутри кавычек. slash — KeePass 1.x: кавычка внутри пишется как \", а \ — как \\
function parseCsv(text, comma, slash) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (slash && c === '\\' && (text[i + 1] === '"' || text[i + 1] === '\\')) cell += text[++i]
      else if (c !== '"') cell += c
      else if (!slash && text[i + 1] === '"') cell += text[++i]
      else quoted = false
    } else if (c === '"' && cell === '') quoted = true
    else if (c === comma) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (quoted) throw new Error('Файл обрывается посередине записи: выгрузите его заново')
  if (cell !== '' || row.length > 0) rows.push([...row, cell])
  return rows.filter((r) => r.some((x) => x.trim() !== ''))
}

// Какой столбец что значит (заголовки — строчными буквами)
const COLUMNS = {
  name: ['name', 'title', 'account', 'название', 'имя'],
  site: ['url', 'website', 'web site', 'login_uri', 'urls', 'сайт', 'адрес'],
  login: ['username', 'login', 'login name', 'login_username', 'user name', 'логин', 'имя пользователя'],
  password: ['password', 'login_password', 'пароль'],
  note: ['note', 'notes', 'comments', 'extra', 'комментарий', 'заметки'],
  totp: ['totp', 'login_totp', 'otpauth'],
  folder: ['folder', 'group', 'collections', 'grouping', 'папка']
}
// Служебное: в записи не нужно
const SKIP = new Set(
  'favorite,fav,archived,reprompt,type,icon,created,last modified,httprealm,formactionorigin,guid,timecreated,timelastused,timepasswordchanged'.split(',')
)

function sourceOf(head) {
  const has = (...names) => names.every((n) => head.includes(n))
  if (has('login_uri', 'login_password')) return 'Bitwarden'
  if (has('account', 'login name', 'web site')) return 'KeePass'
  if (has('group', 'title', 'username')) return 'KeePassXC'
  if (has('otpauth')) return '1Password'
  if (has('httprealm')) return 'Firefox'
  if (has('name', 'url', 'username', 'password')) return 'Chrome'
  return 'CSV'
}

const isSite = (s) => /^https?:\/\//i.test(s) || /^[^\s/:@]+\.[^\s/:@]+(:\d+)?(\/\S*)?$/.test(s)
const bare = (s) =>
  s
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')

// Записи из CSV: { source, entries, empty } — empty: сколько строк без логина, пароля и заметок
function readCsv(text) {
  const first = text.slice(0, text.search(/[\r\n]|$/))
  const comma = [',', ';', '\t'].reduce((a, b) => (first.split(b).length > first.split(a).length ? b : a))
  const slash = /^"?account"?,"?login name"?,/i.test(first)
  const [top, ...rows] = parseCsv(text, comma, slash)
  if (!top) throw new Error('Файл пустой')
  const head = top.map((h) => h.trim().toLowerCase())
  const at = {}
  for (const [key, names] of Object.entries(COLUMNS)) at[key] = head.findIndex((h) => names.includes(h))
  if (at.password < 0 || (at.login < 0 && at.site < 0 && at.name < 0))
    throw new Error('Не похоже на выгрузку паролей: нужны столбцы с паролем и с логином или сайтом')
  const known = new Set(Object.values(at))
  let empty = 0
  const entries = []
  for (const row of rows) {
    const get = (key) => (at[key] < 0 ? '' : row[at[key]] || '')
    const name = get('name').trim()
    const login = get('login').trim()
    const password = get('password')
    const fields = []
    const add = (title, value, secret) => value.trim() && fields.push({ name: title, value, secret })

    // У Bitwarden адресов может быть несколько через запятую
    const [url = '', ...others] = get('site')
      .trim()
      .split(/,(?=[a-z]+:\/\/)/i)
    const site = isSite(url) ? url.replace(/^(https?:\/\/[^/]+)\/$/i, '$1') : name || url
    if (url && site !== url && !isSite(url)) add('Адрес', url, false)
    add('Другие адреса', others.join(' '), false)
    add('Заметка', get('note'), true)
    add('Код 2FA', otpauth(get('totp').trim()), true)
    add('Папка', get('folder'), false)
    head.forEach((h, i) => {
      if (known.has(i) || SKIP.has(h) || !(row[i] || '').trim()) return
      // Свои поля Bitwarden: «имя: значение» по строке
      if (h !== 'fields') return add(top[i].trim() || 'Поле', row[i], true)
      for (const line of row[i].split('\n')) {
        const [, title, value] = line.match(/^(.*?): (.*)$/) || [null, 'Поле', line]
        add(title, value, true)
      }
    })
    if (!login && !password && fields.every((f) => f.name === 'Папка' || f.name === 'Адрес')) {
      empty++
      continue
    }
    entries.push({
      site: site || login,
      login,
      password,
      note: name && bare(name).toLowerCase() !== bare(site).toLowerCase().split('/')[0] && name !== site ? name : '',
      fields
    })
  }
  return { source: sourceOf(head), entries, empty }
}

// Ключ 2FA из выгрузки: ссылка otpauth:// как есть, голый ключ — в виде такой ссылки. По ней окно узнаёт поле с кодом
// (renderer/src/entities/entry/model/totp.ts). Остальное (steam://) остаётся обычным скрытым полем
function otpauth(text) {
  const key = text.replace(/[\s-]/g, '').replace(/=+$/, '').toUpperCase()
  return /^[A-Z2-7]{8,}$/.test(key) ? 'otpauth://totp/?secret=' + key : text
}

// Одна и та же запись: сайт без https://, логин, пароль и значения своих полей
const sameKey = (e) => JSON.stringify([bare(e.site || e.title || '').toLowerCase(), e.login, e.password, (e.fields || []).map((f) => f.value)])

// Что из записи не поместится в сундук (пределы — в core/vault.js)
const tooBig = (e) => e.fields.length > MAX_FIELDS || [e.note, ...e.fields.map((f) => f.value)].some((v) => v.length > MAX_VALUE)

module.exports = { sealCopy, copyOf, openCopy, readCsv, sameKey, tooBig, MIN_PASSWORD }
