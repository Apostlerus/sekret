// Сундук: общая база Autobase команды (или личная база человека, network: false), записи с версиями.
//
// Роли и вход по приглашению с подтверждением — см. apply. Приглашение — одноразовый код blind-pairing:
// ключ сундука новичок получает только после «Пустить».
//
// Ключ шифрования на диске открытым не лежит: Autobase хранит его зашифрованным ключом из пин-кода
// (blind, core/pin.js). В state.json только ключ базы и признак входа. У сундуков до пин-кода ключ шифрования
// лежал в state.json и открытым в хранилище: при первом открытии с blind Autobase шифрует его сам,
// а ключ из state.json убирается.
//
// Отзыв и эпохи. У базы Autobase ключ шифрования один навсегда, поэтому отзыв — переезд сундука в новую базу
// с новым ключом (эпоху). Первая база устройства — в корне хранилища, следующие — в своих пространствах имён того же
// Corestore (state.ns: у переехавшего — по ключу новой базы, у создателя эпохи — случайное).
//   1. Отзывающий (админ или помощник) пишет member.revoke: отозванный больше не писатель, его записи не применяются.
//   2. Создаёт новую базу: epoch.init (роли и имена оставшихся — carry/<устройство>), epoch.carry (записи как есть).
//   3. В старую базу пишет epoch.moved: адрес и ключ новой базы, запечатанные (crypto_box_seal) отдельно для каждого
//      оставшегося устройства его ящиком — парой ключей устройства (device.box). Секрет ящика лежит в state.json
//      зашифрованным ключом сундука, то есть под пин-кодом; у отозванного его нет, ему достаётся только отметка.
//   4. Устройство, увидев epoch.moved со своей печатью, открывает новую базу (читать может сразу) и пишет в старую
//      epoch.join с ключом своего журнала в новой. Админ или помощник, у кого открыты обе базы, пишет в новую
//      epoch.admit — устройство снова писатель, с прежней ролью. Старую базу устройство держит открытой, пока его
//      не приняли; переехавший админ и помощник — пока в новой есть непереехавшие (carry/*), а после отзыва ещё месяц — чтобы отозванный, включённый позже, узнал об отзыве.
//   Устройство, не бывшее в сети, может пропустить несколько переездов: carry/<журнал> и печать для него идут из эпохи
//      в эпоху под тем журналом, с которым его приняли в последний раз, ящик — в carry. Оно проходит базы по очереди, а epoch.join
//      пишет в ту, где его приняли, с пометкой to — в какую базу просится. Поэтому админ и помощник держат все прежние базы,
//      нужные непереехавшим (state.olds). Непереехавшего тоже можно отозвать: отметка — в нынешней базе и в той, где его приняли.
//   5. Отозванное устройство, если оно в сети, увидев revoked/<себя>, стирает общий сундук с диска (личный остаётся).
// Записи, которые отозванный мог видеть, отмечены tochange/<id>; смена пароля в записи отмечает её сменённой.
//
// Тот же класс держит и личную базу человека (own: true): её видят только его устройства, в сеть команды она
// не выходит и при отзыве в команде не меняется. Пока устройство одно, база работает без сети; первый код для своего
// устройства включает ей отдельную сеть (goOnline, признак net в state.json).
//
// Свои устройства одного человека. Роль даётся человеку: у его устройств один person (журнал первого устройства,
// переходит из эпохи в эпоху) и одна роль. Своё устройство человек добавляет сам, при любой роли: own.invite → own.add.
// В личной базе все устройства равны (роль admin), поэтому потерянное может отключить любое из оставшихся.
// Код своего устройства ведёт только в личную базу. Код для общего сундука новое устройство получает уже из неё
// (own.want → own.link), и там его пускает без вопросов любое своё устройство: другие этого кода не видят.
// Версии до 0.0.19 этих записей не знают: сначала обновить всех, потом подключать вторые устройства.
//
// Один человек в разных сундуках. person в каждом свой, поэтому человек ставит на него свой знак: подпись ключом,
// который лежит в его личной базе (own.ident) и один на всех его устройствах. Сошёлся ключ знака — это он же, чужой знак
// себе не поставить. По знаку отзывают сразу из нескольких сундуков (core/vaults.js, elsewhere). Версии до 0.0.26 знака не ставят.
//
// Записи в базе:
//   { type: 'init', name, title }                  создатель базы — админ; title — название сундука
//   { type: 'vault.name', name }                   админ меняет название сундука
//   { type: 'join' }                               вход до ролей (до 0.0.11): принимался сам; после roles.on не действует
//   { type: 'roles.on' }                           админ включает роли в сундуке до 0.0.11
//   { type: 'member.invite', id, publicKey, role, expires }   одноразовое приглашение (blind-pairing) с ролью
//   { type: 'member.add', key, invite, name }      пригласивший пустил устройство по приглашению
//   { type: 'member.role', key, role }             админ меняет роль; новый помощник сменяет прежнего
//   { type: 'member.name', name }                  своё имя: «Мария, ноутбук»
//   { type: 'member.revoke', key }                 отзыв устройства: админ — любого, кроме себя; помощник — участников
//   { type: 'own.invite', id, publicKey, expires } приглашение для своего устройства
//   { type: 'own.add', key, invite, name }         своё устройство принято: роль и person — как у пригласившего
//   { type: 'own.cancel' }                         неиспользованные приглашения своих устройств больше не действуют
//   { type: 'own.shared', key }                    личная база: журнал этого устройства в общем сундуке
//   { type: 'own.want' }                           личная база: этому устройству нужен код общего сундука
//   { type: 'own.link', to, code, expires }        личная база: код общего сундука для устройства to
//   Остальные сундуки (core/vaults.js) называются по id — это person человека в том сундуке: он один у всех его
//   устройств и не меняется при переездах. Записи — только в личной базе:
//   { type: 'own.vault', id, key, epoch, name }    у человека есть такой сундук; key и epoch — его нынешняя база
//   { type: 'own.gone', id }                       человек убрал сундук: со всех своих компьютеров
//   { type: 'own.wish', id }                       этому устройству нужен код сундука id
//   { type: 'own.code', to, id, code, expires }    код сундука id для устройства to
//   { type: 'own.seat', id, key }                  это устройство уже в сундуке id, его журнал там — key
//   { type: 'own.ident', seed }                    личная база: из чего мой ключ для знака; первый остаётся
//   { type: 'member.mark', pk, sig }               мой знак: sig — подпись моего person в этом сундуке
//   { type: 'device.box', pk }                     открытый ключ ящика устройства: им запечатывают ключ новой эпохи
//   { type: 'epoch.moved', key, epoch, seals }     сундук переехал; seals — { устройство: печать } (только админ, помощник)
//   { type: 'epoch.join', key, to }                в старой базе: мой журнал в новой — key; to — какая новая база (нет — следующая)
//   { type: 'epoch.init', epoch, prev, role, name, members, tabs, revoked }   первая запись новой эпохи
//   { type: 'epoch.carry', entries }               записи, перенесённые из прежней эпохи (только создатель эпохи)
//   { type: 'epoch.admit', old, key }              в новой базе: устройство old переехало с журналом key
//   { type: 'entry.put', id, title, site, login, password, note, fields }   title — у записей до 0.1.0, новые его не задают
//   { type: 'tab.put', id, name, order }          своя вкладка сундука (админ и помощник): создать или переименовать
//                     env: true — не вкладка, а среда: прод, стейдж, тест. Метка у записи та же, в tabs
//   { type: 'star', ids, on }                      в избранное и из него (только личная база)
//   { type: 'tab.del', id }                        убрать вкладку; записи остаются, метка у них просто не показывается
//                     at — часы автора; back — номер версии, которую вернули (есть, если это возврат)
//   { type: 'clash.done', id, edits }             с перекрытыми правками разобрались
//   { type: 'epoch.history', items }               прежние версии записей из прошлой эпохи (только создатель эпохи)
//   { type: 'entry.tochange', id }                 запись перенесли сюда из другого сундука: пароль там видели, его надо сменить
//   { type: 'entry.trash', id, at }                в корзину (at — часы того, кто удалил)
//   { type: 'entry.restore', id }                  из корзины обратно
//   { type: 'entry.purge', id }                    навсегда: из вида базы; в журнале остаётся зашифрованным до переезда
// Вид базы:
//   device/<журнал>   {}                               принятое устройство (писатель Autobase)
//   member/<журнал>   { role, name, by }               роль: admin, helper, member, viewer; у устройств до ролей записи нет
//                     was — журнал, под которым он ехал в эту эпоху; mark — знак человека, открытый ключ; person — чьё устройство; shared, want, seats, wishes — только в личной базе (см. own.*)
//   invite/<id>       { publicKey, role, expires, by, used }, у приглашения своего устройства role own и person
//   link/<журнал>     { code, expires }                личная база: код общего сундука для этого устройства
//   code/<журнал>/<id> { code, expires }               личная база: код сундука id для этого устройства
//   vault/<id>        { key, epoch, name } или { gone }  личная база: сундуки человека
//   meta/ident        { seed }                         личная база: ключ для знака
//   meta/name         { name }                         название сундука; нет — не называли
//   box/<журнал>      { pk }                           ящик устройства
//   revoked/<журнал>  { name, by, at }                 отозванное устройство
//   join/<журнал>     { key, to }                          в старой базе: журнал устройства в новой
//   carry/<журнал>    { role, name, box }                 в новой базе: устройство прежней эпохи, ещё не переехавшее
//   meta/moved        { key, epoch, seals, by }        в старой базе: куда переехал сундук
//   meta/init         { by, epoch, prev, revoked }     у новой эпохи — с какой базы она продолжается и кого отозвали
//   meta/roles        {}                               роли включены: вход только по приглашению с подтверждением
//   tab/<id>          { name, order, env, hidden }     своя вкладка; env — среда, hidden — встроенная среда, которую убрали.
//                     Встроенные среды (ENVS) есть в каждом сундуке без записи в базе: она появляется, если их меняют
//   entry/<id>        { id, title, site, login, password, note, fields, tabs, version, by, trashed }
// tabs — в каких своих вкладках запись (id вкладок, как метки: может быть в нескольких). Старые версии tabs не присылают —
// тогда у записи остаются прежние
//   clash/<id>        { lost: [{ edit, version, who }] }  правки, которые перекрыла другая, сделанная одновременно; нет — всё в порядке
//   history/<id>/<версия>   прежняя версия записи целиком: кладётся, когда запись правят; корзина версий не прибавляет в историю.
//                     at, who — когда и кто её записал (имя на тот момент: ключ устройства при переезде меняется)
//   star/<id>         {}                               избранная запись (общая или личная). Только в личной базе: у каждого своё
//   tochange/<id>     { done }                         запись, которую отозванный мог видеть: пароль надо сменить
// trashed — { at, by }, пока запись в корзине; правка записи в корзине её не возвращает, возвращает только restore
// fields — свои поля записи сверх логина и пароля: [{ name, value, secret }], например токен API.
// secret — показывать ли точками. У записей до полей fields нет: читается как []
//
// Права админа. Молчит дольше срока — помощник заявляет права (claim), через 14 дней с заверением свидетеля
// подтверждает (claim.confirm) и переезжает с сундуком в новую эпоху уже админом. Отметки «на связи» — alive/<устройство>.
// Лист восстановления (core/recovery.js): recovery.set кладёт открытый ключ листа, recovery.claim делает устройство админом.
const fs = require('fs')
const path = require('path')
const Corestore = require('corestore')
const Hyperswarm = require('hyperswarm')
const Wakeup = require('protomux-wakeup')
const crypto = require('hypercore-crypto')
const b4a = require('b4a')
const Autobase = require('autobase')
const BlindPairing = require('blind-pairing')
const { watchNetwork } = require('./network')
const z32 = require('z32')
const recovery = require('./recovery')
const { openBase } = require('./base')

const sodium = require('sodium-native')

const hex = (buf) => b4a.toString(buf, 'hex')

// Секрет под ключом (secretbox): секрет ящика устройства лежит в state.json под ключом сундука
function secretSeal(plain, key) {
  const out = b4a.alloc(sodium.crypto_secretbox_NONCEBYTES + plain.byteLength + sodium.crypto_secretbox_MACBYTES)
  const nonce = out.subarray(0, sodium.crypto_secretbox_NONCEBYTES)
  sodium.randombytes_buf(nonce)
  sodium.crypto_secretbox_easy(out.subarray(nonce.byteLength), plain, nonce, key)
  return out
}
function secretOpen(boxed, key) {
  const nonce = boxed.subarray(0, sodium.crypto_secretbox_NONCEBYTES)
  const box = boxed.subarray(nonce.byteLength)
  if (box.byteLength < sodium.crypto_secretbox_MACBYTES) return null
  const out = b4a.alloc(box.byteLength - sodium.crypto_secretbox_MACBYTES)
  return sodium.crypto_secretbox_open_easy(out, box, nonce, key) ? out : null
}
// Печать для одного устройства: открыть её может только владелец секрета ящика
function boxSeal(pk, text) {
  const msg = b4a.from(text)
  const out = b4a.alloc(msg.byteLength + sodium.crypto_box_SEALBYTES)
  sodium.crypto_box_seal(out, msg, pk)
  return b4a.toString(out, 'hex')
}
function boxOpen(sealed, pk, sk) {
  const c = b4a.from(sealed, 'hex')
  if (c.byteLength <= sodium.crypto_box_SEALBYTES) return null
  const out = b4a.alloc(c.byteLength - sodium.crypto_box_SEALBYTES)
  return sodium.crypto_box_seal_open(out, c, pk, sk) ? b4a.toString(out) : null
}

// Свои поля записи: не больше 32, имя до 64 знаков, значение до 10 000; пустые (без имени и значения) отбрасываются
const MAX_FIELDS = 32
function cleanFields(fields) {
  if (!Array.isArray(fields)) return []
  return fields
    .slice(0, MAX_FIELDS)
    .map((f) => ({
      name: String((f && f.name) || '').slice(0, 64),
      value: String((f && f.value) || '').slice(0, 10000),
      secret: !(f && f.secret === false)
    }))
    .filter((f) => f.name || f.value)
}
const MAX_TABS = 32
const isTabId = (id) => typeof id === 'string' && /^[0-9a-z]{1,16}$/.test(id)
const ENVS = [
  { id: 'envprod', name: 'Прод', order: 1 },
  { id: 'envstage', name: 'Стейдж', order: 2 },
  { id: 'envtest', name: 'Тест', order: 3 }
]
const isBuiltInEnv = (id) => ENVS.some((e) => e.id === id)
// Значение tab/<id> в виде базы
function tabValue(t, env) {
  const out = { name: String(t.name).slice(0, 40), order: Number(t.order) || 0 }
  if (env) out.env = true
  if (env && t.hidden === true) out.hidden = true
  return out
}
function cleanTabs(tabs) {
  if (!Array.isArray(tabs)) return []
  return [...new Set(tabs.filter(isTabId))].slice(0, MAX_TABS)
}
const unhex = (str) => b4a.from(str, 'hex')
const isKey = (str) => typeof str === 'string' && /^[0-9a-f]{64}$/.test(str)
const cleanName = (name) =>
  String(name || '')
    .trim()
    .slice(0, 64)

// Название сундука
const cleanTitle = (title) =>
  String(title || '')
    .trim()
    .slice(0, 40)

// Роли. Права проверяет каждый компьютер сам в apply: действие без права у всех одинаково не применяется
const ROLES = ['admin', 'helper', 'helper2', 'member', 'viewer']
const can = {
  write: (role) => role === 'admin' || role === 'helper' || role === 'helper2' || role === 'member',
  invite: (role) => role === 'admin' || role === 'helper',
  admin: (role) => role === 'admin'
}

// Роль журнала. Устройства, вошедшие до ролей, — участники, создатель сундука — админ
async function roleOf(view, writer) {
  const member = await view.get('member/' + writer)
  if (member !== null) return member.value.role
  if ((await view.get('device/' + writer)) === null) return null
  const init = await view.get('meta/init')
  return init !== null && init.value.by === writer ? 'admin' : 'member'
}

// Чьё это устройство. Нет отметки — устройство у человека первое, человек обозначен его журналом
async function personOf(view, key) {
  for (const prefix of ['member/', 'carry/']) {
    const member = await view.get(prefix + key)
    if (member !== null) return member.value.person || key
  }
  return key
}

const DAY = 24 * 60 * 60 * 1000
const INVITE_TTL = DAY
// Передача прав админа после молчания: срок задаёт админ (0 — не передавать), заявка ждёт 14 дней
const HANDOVER_MONTHS = [0, 3, 6, 12]
const DEFAULT_MONTHS = 6
const CLAIM_WAIT = 14 * DAY
// Отзывавший держит прежнюю базу в сети ещё месяц: отозванный компьютер, включённый позже, узнает об отзыве и сотрёт сундук
const REVOKED_HOLD = 30 * DAY
const isTime = (at) => Number.isFinite(at) && at > 0

// Кто сейчас с этой ролью: { key, name, alive }. Устройство, не успевшее переехать, лежит в carry/.
// Устройств у человека может быть несколько: на связи он, пока на связи хотя бы одно
async function holderOf(view, role) {
  let found = null
  for (const prefix of ['member', 'carry']) {
    for await (const { key, value } of view.createReadStream({ gt: prefix + '/', lt: prefix + '0' })) {
      if (value.role !== role) continue
      const id = key.slice(prefix.length + 1)
      const alive = prefix === 'member' ? await view.get('alive/' + id) : null
      const at = alive ? alive.value.at : value.alive || null
      if (found === null) found = { key: id, name: value.name, alive: at }
      else if (at !== null && (found.alive === null || at > found.alive)) found.alive = at
    }
  }
  return found
}

// Может ли помощник с этой ролью заявить права админа в момент at. Нет отметки «на связи» — срок не считается
async function mayClaim(view, role, at) {
  if (role !== 'helper' && role !== 'helper2') return false
  const settings = await view.get('meta/settings')
  const period = (settings ? settings.value.months : DEFAULT_MONTHS) * 30 * DAY
  if (period === 0) return false
  const silent = (who) => who.alive !== null && at - who.alive >= period
  const admin = await holderOf(view, 'admin')
  if (admin === null || !silent(admin)) return false
  if (role === 'helper') return true
  const helper = await holderOf(view, 'helper')
  return helper === null || silent(helper)
}

// Сколько человек в сундуке, вместе с непереехавшими: вдвоём свидетеля нет
async function peopleCount(view) {
  const people = new Set()
  for (const prefix of ['device/', 'carry/'])
    for await (const { key } of view.createReadStream({ gt: prefix, lt: prefix.slice(0, -1) + '0' })) people.add(await personOf(view, key.slice(prefix.length)))
  return people.size
}

// Что подписывают знаком: person у каждого сундука свой, поэтому подпись из одного в другом не годится
const markOf = (person) => b4a.from('sekret/person/' + person)

// Отметки «чьё устройство», которые переходят в новую эпоху
function ownOf(m) {
  const out = {}
  if (isKey(m.person)) out.person = m.person
  if (isKey(m.mark)) out.mark = m.mark
  if (isKey(m.shared)) out.shared = m.shared
  if (m.want === true) out.want = true
  if (m.seats && typeof m.seats === 'object') out.seats = Object.fromEntries(Object.entries(m.seats).filter(([id, key]) => isKey(id) && isKey(key)))
  if (Array.isArray(m.wishes)) out.wishes = m.wishes.filter(isKey)
  return out
}

// История записи: версии по порядку номеров
const historyKey = (id, version) => `history/${id}/${String(version).padStart(8, '0')}`
const historyRange = (id) => ({ gt: `history/${id}/`, lt: `history/${id}0` })
// Какая это правка: по часам автора. Номер версии не годится: он сдвигается, когда доходят чужие правки, и растёт от корзины.
// У записей до 0.0.20 времени нет — тогда по номеру
const isEdit = (x) => typeof x === 'string' && /^v?\d{1,16}$/.test(x)
const editOf = (e) => (isTime(e.at) ? String(e.at) : 'v' + e.version)
const contentOf = (e) =>
  JSON.stringify([e.title || '', e.site, e.login, e.password, e.note || '', cleanFields(e.fields).map((f) => [f.name, f.value, f.secret])])
// Перекрытые правки: [{ edit, version, who }], не больше десяти последних
const cleanLost = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((x) => x && isEdit(x.edit) && Number.isSafeInteger(x.version) && x.version > 0)
    .slice(-10)
    .map((x) => ({ edit: x.edit, version: x.version, who: cleanName(x.who) }))
// Когда, кто и не возврат ли это: у записей до 0.0.20 ничего из этого нет
function originOf(e) {
  const out = {}
  if (isTime(e.at)) out.at = e.at
  if (e.who) out.who = cleanName(e.who)
  if (Number.isSafeInteger(e.back) && e.back > 0) out.back = e.back
  return out
}

async function apply(nodes, view, host) {
  for (const node of nodes) {
    const op = node.value
    if (!op || typeof op.type !== 'string') continue
    const writer = hex(node.from.key)

    if (op.type === 'init') {
      if ((await view.get('meta/init')) !== null) continue
      await view.put('meta/init', { by: writer })
      await view.put('meta/roles', {})
      await view.put('device/' + writer, {})
      await view.put('member/' + writer, { role: 'admin', name: cleanName(op.name), by: writer })
      if (cleanTitle(op.title)) await view.put('meta/name', { name: cleanTitle(op.title) })
      continue
    }

    if (op.type === 'epoch.init') {
      if ((await view.get('meta/init')) !== null) continue
      const myRole = ['admin', 'helper'].includes(op.role) ? op.role : 'helper'
      await view.put('meta/init', {
        by: writer,
        epoch: Number(op.epoch) || 0,
        prev: isKey(op.prev) ? op.prev : null,
        // Права перешли после молчания админа: новому админу нужен помощник
        handover: op.handover === true,
        revoked: Array.isArray(op.revoked) ? op.revoked.map(cleanName).slice(0, 32) : []
      })
      await view.put('meta/roles', {})
      await view.put('device/' + writer, {})
      await view.put('member/' + writer, { role: myRole, name: cleanName(op.name), by: writer, ...ownOf(op) })
      for (const t of Array.isArray(op.tabs) ? op.tabs.slice(0, MAX_TABS) : []) {
        if (t && isTabId(t.id) && t.name) await view.put('tab/' + t.id, tabValue(t, t.env === true || isBuiltInEnv(t.id)))
      }
      for (const m of Array.isArray(op.members) ? op.members.slice(0, 1000) : []) {
        if (!m || !isKey(m.old) || m.old === writer || !ROLES.includes(m.role)) continue
        await view.put('carry/' + m.old, {
          role: m.role,
          name: cleanName(m.name),
          alive: isTime(m.alive) ? m.alive : null,
          ...(isKey(m.box) ? { box: m.box } : {}),
          ...ownOf(m)
        })
      }
      if (cleanTitle(op.title)) await view.put('meta/name', { name: cleanTitle(op.title) })
      if (isTime(op.alive)) await view.put('alive/' + writer, { at: op.alive })
      if (HANDOVER_MONTHS.includes(op.months)) await view.put('meta/settings', { months: op.months })
      if (op.recovery && isKey(op.recovery.sign))
        await view.put('meta/recovery', { sign: op.recovery.sign, used: Array.isArray(op.recovery.used) ? op.recovery.used.filter(isKey) : [] })
      continue
    }

    if (op.type === 'epoch.carry') {
      const init = await view.get('meta/init')
      if (init === null || init.value.by !== writer || !Array.isArray(op.entries)) continue
      for (const e of op.entries.slice(0, 200)) {
        if (!e || typeof e.id !== 'string' || e.id.length > 64) continue
        await view.put('entry/' + e.id, {
          id: e.id,
          title: String(e.title || ''),
          site: String(e.site || ''),
          login: String(e.login || ''),
          password: String(e.password || ''),
          note: String(e.note || '').slice(0, 10000),
          fields: cleanFields(e.fields),
          tabs: cleanTabs(e.tabs),
          version: Number(e.version) || 1,
          by: String(e.by || '').slice(0, 8),
          ...originOf(e),
          trashed: e.trashed && typeof e.trashed === 'object' ? { at: Number(e.trashed.at) || 0, by: String(e.trashed.by || '').slice(0, 8) } : null
        })
        const lost = cleanLost(e.lost)
        if (lost.length > 0) await view.put('clash/' + e.id, { lost })
        if (init.value.revoked.length > 0) await view.put('tochange/' + e.id, { done: false })
      }
      continue
    }

    if (op.type === 'join') {
      if ((await view.get('meta/roles')) !== null) continue
      if ((await view.get('device/' + writer)) !== null) continue
      await host.addWriter(node.from.key, { indexer: true })
      await view.put('device/' + writer, {})
      continue
    }

    const role = await roleOf(view, writer)
    if (role === null) continue

    if (op.type === 'roles.on') {
      if (can.admin(role)) await view.put('meta/roles', {})
      continue
    }

    if (op.type === 'device.box') {
      if (typeof op.pk === 'string' && /^[0-9a-f]{64}$/.test(op.pk)) await view.put('box/' + writer, { pk: op.pk })
      continue
    }

    if (op.type === 'epoch.join') {
      if (isKey(op.key)) await view.put('join/' + writer, { key: op.key, ...(isKey(op.to) ? { to: op.to } : {}) })
      continue
    }

    if (op.type === 'member.revoke') {
      if (!can.invite(role) || !isKey(op.key) || op.key === writer) continue
      const carried = await view.get('carry/' + op.key)
      const target = carried !== null ? carried.value.role : await roleOf(view, op.key)
      if (target === null) continue
      // Своё второе устройство отзывают с той же ролью; чужого админа — никто, чужого помощника — только админ
      const mine = (await personOf(view, op.key)) === (await personOf(view, writer))
      if (!mine && (target === 'admin' || (target.startsWith('helper') && !can.admin(role)))) continue
      const member = carried || (await view.get('member/' + op.key))
      await view.put('revoked/' + op.key, { name: member ? member.value.name : '', by: writer, at: Number(op.at) || 0 })
      await view.del('carry/' + op.key)
      await view.del('member/' + op.key)
      await view.del('device/' + op.key)
      await view.del('box/' + op.key)
      await view.del('alive/' + op.key)
      await view.del('link/' + op.key)
      for await (const { key } of view.createReadStream({ gt: `code/${op.key}/`, lt: `code/${op.key}0` })) await view.del(key)
      // Писателем Autobase он остаётся (removeWriter внутри apply закрывает вид базы у всех), но его записи
      // не применяются: роли у него больше нет. А старая база после отзыва брошена — сундук переезжает
      continue
    }

    if (op.type === 'epoch.moved') {
      if (!isKey(op.key) || (await view.get('meta/moved')) !== null) continue
      // Второй помощник переезжает только с подтверждённой заявкой на права админа
      const claim = await view.get('meta/claim')
      if (!can.invite(role) && !(claim !== null && claim.value.confirmed && claim.value.by === writer)) continue
      const seals = {}
      for (const [k, v] of Object.entries(op.seals || {})) if (isKey(k) && typeof v === 'string' && v.length < 1000) seals[k] = v
      await view.put('meta/moved', { key: op.key, epoch: Number(op.epoch) || 0, seals, by: writer })
      continue
    }

    if (op.type === 'epoch.admit') {
      if (!can.invite(role) || !isKey(op.old) || !isKey(op.key)) continue
      const carried = await view.get('carry/' + op.old)
      if (carried === null || (await view.get('device/' + op.key)) !== null) continue
      const { role: carriedRole, name, alive } = carried.value
      const own = { person: op.old, ...ownOf(carried.value) }
      // Индексатор — одно устройство человека: иначе потеря второго остановила бы закрепление записей
      let another = false
      for await (const { value } of view.createReadStream({ gt: 'member/', lt: 'member0' })) if (value.person === own.person) another = true
      await host.addWriter(unhex(op.key), { indexer: !another && (carriedRole === 'admin' || carriedRole === 'helper' || carriedRole === 'helper2') })
      if (alive) await view.put('alive/' + op.key, { at: alive })
      await view.put('device/' + op.key, {})
      await view.put('member/' + op.key, { role: carriedRole, name, by: writer, was: op.old, ...own })
      // Ящик у устройства тот же: без него следующий отзыв, случившийся сразу, оставил бы принятого без ключа
      if (carried.value.box) await view.put('box/' + op.key, { pk: carried.value.box })
      await view.del('carry/' + op.old)
      continue
    }

    if (op.type === 'vault.name') {
      if (can.admin(role) && cleanTitle(op.name)) await view.put('meta/name', { name: cleanTitle(op.name) })
      continue
    }

    if (op.type === 'member.name') {
      const me = await view.get('member/' + writer)
      await view.put('member/' + writer, { ...(me ? me.value : { role, by: writer }), name: cleanName(op.name) })
      continue
    }

    if (op.type === 'member.mark') {
      if (!isKey(op.pk) || typeof op.sig !== 'string' || !/^[0-9a-f]{128}$/.test(op.sig)) continue
      if (!crypto.verify(markOf(await personOf(view, writer)), unhex(op.sig), unhex(op.pk))) continue
      const me = await view.get('member/' + writer)
      await view.put('member/' + writer, { ...(me ? me.value : { role, name: '', by: writer }), mark: op.pk })
      continue
    }

    if (op.type === 'own.ident') {
      if (isKey(op.seed) && (await view.get('meta/ident')) === null) await view.put('meta/ident', { seed: op.seed })
      continue
    }

    if (op.type === 'member.invite') {
      if (!can.invite(role) || !isKey(op.id) || !isKey(op.publicKey)) continue
      if (!['helper', 'member', 'viewer'].includes(op.role) || (op.role === 'helper' && !can.admin(role))) continue
      if ((await view.get('invite/' + op.id)) !== null) continue
      await view.put('invite/' + op.id, { publicKey: op.publicKey, role: op.role, expires: Number(op.expires) || 0, by: writer, used: null })
      continue
    }

    if (op.type === 'member.add') {
      if (!can.invite(role) || !isKey(op.key) || !isKey(op.invite)) continue
      const invite = await view.get('invite/' + op.invite)
      if (invite === null || invite.value.role === 'own' || invite.value.used !== null) continue
      if ((await view.get('device/' + op.key)) !== null) continue
      // Помощника пускает только админ
      if (invite.value.role === 'helper' && !can.admin(role)) continue
      await host.addWriter(unhex(op.key), { indexer: invite.value.role === 'helper' })
      await view.put('device/' + op.key, {})
      if (invite.value.role === 'helper') await demote(view, 'helper')
      await view.put('member/' + op.key, { role: invite.value.role, name: cleanName(op.name), by: writer })
      await view.put('invite/' + op.invite, { ...invite.value, used: op.key })
      continue
    }

    if (op.type === 'own.invite') {
      if (!isKey(op.id) || !isKey(op.publicKey) || (await view.get('invite/' + op.id)) !== null) continue
      const person = await personOf(view, writer)
      await view.put('invite/' + op.id, { publicKey: op.publicKey, role: 'own', expires: Number(op.expires) || 0, by: writer, person, used: null })
      continue
    }

    if (op.type === 'own.add') {
      if (!isKey(op.key) || !isKey(op.invite)) continue
      const invite = await view.get('invite/' + op.invite)
      if (invite === null || invite.value.role !== 'own' || invite.value.used !== null) continue
      if ((await view.get('device/' + op.key)) !== null) continue
      const person = await personOf(view, writer)
      if (invite.value.person !== person) continue
      await host.addWriter(unhex(op.key), { indexer: false })
      await view.put('device/' + op.key, {})
      await view.put('member/' + op.key, { role, name: cleanName(op.name), by: writer, person })
      await view.put('invite/' + op.invite, { ...invite.value, used: op.key })
      continue
    }

    if (op.type === 'own.cancel') {
      const person = await personOf(view, writer)
      for await (const { key, value } of view.createReadStream({ gt: 'invite/', lt: 'invite0' }))
        if (value.role === 'own' && value.person === person && value.used === null) await view.del(key)
      continue
    }

    if (op.type === 'own.shared' || op.type === 'own.want') {
      const me = await view.get('member/' + writer)
      const { shared: _shared, want: _want, ...rest } = me ? me.value : { role, name: '', by: writer }
      if (op.type === 'own.want') await view.put('member/' + writer, { ...rest, want: true })
      else if (isKey(op.key)) {
        await view.put('member/' + writer, { ...rest, shared: op.key })
        await view.del('link/' + writer)
      }
      continue
    }

    if (op.type === 'own.link') {
      if (!isKey(op.to) || typeof op.code !== 'string' || op.code.length > 1000 || (await view.get('device/' + op.to)) === null) continue
      if ((await personOf(view, op.to)) !== (await personOf(view, writer))) continue
      await view.put('link/' + op.to, { code: op.code, expires: Number(op.expires) || 0 })
      continue
    }

    if (op.type === 'own.vault') {
      if (!isKey(op.id) || !isKey(op.key)) continue
      const prev = await view.get('vault/' + op.id)
      const epoch = Number.isSafeInteger(op.epoch) && op.epoch >= 0 ? op.epoch : 0
      // Отставшее устройство не возвращает прежнюю базу
      if (prev !== null && (prev.value.gone || prev.value.epoch >= epoch)) continue
      await view.put('vault/' + op.id, { key: op.key, epoch, name: cleanTitle(op.name) })
      continue
    }

    if (op.type === 'own.gone') {
      if (isKey(op.id)) await view.put('vault/' + op.id, { gone: true })
      continue
    }

    if (op.type === 'own.wish' || op.type === 'own.seat') {
      const me = await view.get('member/' + writer)
      if (me === null || !isKey(op.id)) continue
      const { seats = {}, wishes = [] } = me.value
      const rest = wishes.filter((id) => id !== op.id)
      if (op.type === 'own.wish') await view.put('member/' + writer, { ...me.value, wishes: [...rest, op.id].slice(-64) })
      else if (isKey(op.key)) {
        await view.put('member/' + writer, { ...me.value, wishes: rest, seats: { ...seats, [op.id]: op.key } })
        await view.del(`code/${writer}/${op.id}`)
      }
      continue
    }

    if (op.type === 'own.code') {
      if (!isKey(op.to) || !isKey(op.id) || typeof op.code !== 'string' || op.code.length > 1000 || (await view.get('device/' + op.to)) === null) continue
      if ((await personOf(view, op.to)) !== (await personOf(view, writer))) continue
      await view.put(`code/${op.to}/${op.id}`, { code: op.code, expires: Number(op.expires) || 0 })
      continue
    }

    if (op.type === 'member.role') {
      if (!can.admin(role) || !isKey(op.key) || op.key === writer || !['helper', 'helper2', 'member', 'viewer'].includes(op.role)) continue
      const target = await roleOf(view, op.key)
      if (target === null || target === 'admin') continue
      const prev = await view.get('member/' + op.key)
      const person = await personOf(view, op.key)
      if (op.role === 'helper' || op.role === 'helper2') await demote(view, op.role)
      await view.put('member/' + op.key, { ...(prev ? prev.value : { name: '', by: writer }), role: op.role })
      // Роль — человеку: у остальных его устройств она та же
      for (const prefix of ['member', 'carry'])
        for await (const { key, value } of view.createReadStream({ gt: prefix + '/', lt: prefix + '0' }))
          if (value.role !== op.role && (value.person || key.slice(prefix.length + 1)) === person) await view.put(key, { ...value, role: op.role })
      continue
    }

    // Отметка «на связи»: по ней считают молчание админа. Отметка админа снимает заявку на его права, а отметки
    // остальных её заверяют: видел заявку и прожил после этого 14 дней по своим часам
    if (op.type === 'alive') {
      if (!isTime(op.at)) continue
      await view.put('alive/' + writer, { at: op.at })
      const claim = await view.get('meta/claim')
      if (claim === null || claim.value.by === writer) continue
      if (role === 'admin' || (role === 'helper' && claim.value.role === 'helper2')) {
        await view.del('meta/claim')
        continue
      }
      // Второе устройство заявителя — не свидетель
      if ((await personOf(view, claim.value.by)) === (await personOf(view, writer))) continue
      const seen = claim.value.seen[writer]
      if (seen === undefined) await view.put('meta/claim', { ...claim.value, seen: { ...claim.value.seen, [writer]: op.at } })
      else if (!claim.value.witness && op.at - seen >= CLAIM_WAIT) await view.put('meta/claim', { ...claim.value, witness: writer })
      continue
    }

    if (op.type === 'settings') {
      if (can.admin(role) && HANDOVER_MONTHS.includes(op.months)) await view.put('meta/settings', { months: op.months })
      continue
    }

    if (op.type === 'claim') {
      if (!isTime(op.at) || (await view.get('meta/claim')) !== null || !(await mayClaim(view, role, op.at))) continue
      await view.put('meta/claim', { by: writer, role, at: op.at, seen: {}, witness: null, confirmed: false })
      continue
    }

    if (op.type === 'claim.confirm') {
      const claim = await view.get('meta/claim')
      if (claim === null || claim.value.by !== writer || !isTime(op.at) || op.at - claim.value.at < CLAIM_WAIT) continue
      if (!claim.value.witness && (await peopleCount(view)) > 2) continue
      await view.put('meta/claim', { ...claim.value, confirmed: true })
      continue
    }

    // Лист восстановления (core/recovery.js): новый лист заменяет прежний
    if (op.type === 'recovery.set') {
      if (can.admin(role) && isKey(op.sign)) await view.put('meta/recovery', { sign: op.sign, used: [] })
      continue
    }

    // Устройство с листом становится админом. Пишет любой принятый, право даёт подпись ключом листа
    if (op.type === 'recovery.claim') {
      const sheet = await view.get('meta/recovery')
      if (sheet === null || !recovery.verifyClaim(sheet.value.sign, op.key, op.sig)) continue
      if (sheet.value.used.includes(op.key) || (await view.get('device/' + op.key)) !== null) continue
      const old = await holderOf(view, 'admin')
      await host.addWriter(unhex(op.key), { indexer: true })
      await demote(view, 'admin')
      await view.put('device/' + op.key, {})
      await view.put('member/' + op.key, { role: 'admin', name: cleanName(op.name), by: writer })
      await view.put('meta/recovery', { ...sheet.value, used: [...sheet.value.used, op.key] })
      await view.put('meta/recovered', { key: op.key, name: cleanName(op.name), old: old ? old.key : null, oldName: old ? old.name : '' })
      await view.del('meta/claim')
      continue
    }

    if (op.type === 'entry.put') {
      if (!can.write(role)) continue
      if (typeof op.id !== 'string' || op.id.length > 64) continue
      const prev = await view.get('entry/' + op.id)
      // Пароль после отзыва сменили — запись уходит из списка «Что сменить». Вернули прежний — снова в нём: отозванный мог его видеть
      if (prev !== null && String(op.password || '') !== prev.value.password && (await view.get('tochange/' + op.id)) !== null)
        await view.put('tochange/' + op.id, { done: !(Number.isSafeInteger(op.back) && op.back > 0) })
      if (prev !== null) {
        const { trashed: _trashed, tabs: _tabs, ...past } = prev.value
        await view.put(historyKey(op.id, past.version), past)
      }
      const author = await view.get('member/' + writer)
      const next = {
        id: op.id,
        title: String(op.title || ''),
        site: String(op.site || ''),
        login: String(op.login || ''),
        password: String(op.password || ''),
        note: String(op.note || '').slice(0, 10000),
        fields: cleanFields(op.fields),
        tabs: Array.isArray(op.tabs) ? cleanTabs(op.tabs) : prev === null ? [] : prev.value.tabs || [],
        version: prev === null ? 1 : prev.value.version + 1,
        by: writer.slice(0, 8),
        ...originOf({ at: op.at, back: op.back, who: author ? author.value.name : '' }),
        trashed: prev === null ? null : prev.value.trashed || null
      }
      await view.put('entry/' + op.id, next)
      // Автор правил не то, что лежало перед ним (over — какую правку он видел): чужая правка ушла в историю незамеченной
      if (prev !== null && isEdit(op.over) && op.over !== editOf(prev.value) && contentOf(prev.value) !== contentOf(next)) {
        const clash = await view.get('clash/' + op.id)
        const lost = { edit: editOf(prev.value), version: prev.value.version, who: prev.value.who || prev.value.by }
        await view.put('clash/' + op.id, { lost: cleanLost([...(clash === null ? [] : clash.value.lost), lost]) })
      }
      continue
    }

    // Разобрались: edits — какие перекрытые правки человек видел. Появившаяся тем временем останется отмеченной
    if (op.type === 'clash.done') {
      if (!can.write(role) || typeof op.id !== 'string' || !Array.isArray(op.edits)) continue
      const clash = await view.get('clash/' + op.id)
      if (clash === null) continue
      const lost = clash.value.lost.filter((x) => !op.edits.includes(x.edit))
      if (lost.length > 0) await view.put('clash/' + op.id, { lost })
      else await view.del('clash/' + op.id)
      continue
    }

    if (op.type === 'tab.put') {
      if (!can.invite(role) || !isTabId(op.id)) continue
      const name = String(op.name || '')
        .trim()
        .slice(0, 40)
      if (!name) continue
      const prev = await view.get('tab/' + op.id)
      if (prev === null) {
        let count = 0
        for await (const _ of view.createReadStream({ gt: 'tab/', lt: 'tab0' })) count++
        if (count >= MAX_TABS) continue
      }
      const env = isBuiltInEnv(op.id) || (prev === null ? op.env === true : prev.value.env === true)
      await view.put('tab/' + op.id, tabValue({ name, order: op.order }, env))
      continue
    }

    if (op.type === 'tab.del') {
      if (!can.invite(role) || !isTabId(op.id)) continue
      const builtIn = ENVS.find((e) => e.id === op.id)
      if (builtIn) await view.put('tab/' + op.id, tabValue({ ...builtIn, hidden: true }, true))
      else await view.del('tab/' + op.id)
      continue
    }

    if (op.type === 'star') {
      if (!can.write(role) || !Array.isArray(op.ids)) continue
      for (const id of op.ids.slice(0, 200)) {
        if (typeof id !== 'string' || id === '' || id.length > 64) continue
        if (op.on === true) await view.put('star/' + id, {})
        else await view.del('star/' + id)
      }
      continue
    }

    if (op.type === 'entry.tochange') {
      if (can.write(role) && typeof op.id === 'string' && (await view.get('entry/' + op.id)) !== null) await view.put('tochange/' + op.id, { done: false })
      continue
    }

    if (op.type === 'epoch.history') {
      const init = await view.get('meta/init')
      if (init === null || init.value.by !== writer || !Array.isArray(op.items)) continue
      for (const e of op.items.slice(0, 200)) {
        if (!e || typeof e.id !== 'string' || e.id.length > 64 || !Number.isSafeInteger(e.version) || e.version < 1) continue
        await view.put(historyKey(e.id, e.version), {
          id: e.id,
          title: String(e.title || ''),
          site: String(e.site || ''),
          login: String(e.login || ''),
          password: String(e.password || ''),
          note: String(e.note || '').slice(0, 10000),
          fields: cleanFields(e.fields),
          version: e.version,
          by: String(e.by || '').slice(0, 8),
          ...originOf(e)
        })
      }
      continue
    }

    if (op.type === 'entry.trash' || op.type === 'entry.restore' || op.type === 'entry.purge') {
      if (!can.write(role) || typeof op.id !== 'string') continue
      if (op.type === 'entry.purge' && !can.admin(role)) continue
      const prev = await view.get('entry/' + op.id)
      if (prev === null) continue
      if (op.type === 'entry.purge') {
        await view.del('entry/' + op.id)
        await view.del('clash/' + op.id)
        for await (const { key } of view.createReadStream(historyRange(op.id))) await view.del(key)
        continue
      }
      const trashed = op.type === 'entry.trash' ? { at: Number(op.at) || 0, by: writer.slice(0, 8) } : null
      await view.put('entry/' + op.id, { ...prev.value, trashed, version: prev.value.version + 1, by: writer.slice(0, 8) })
    }
  }
}

// Админ, помощник и второй помощник — по одному: новый сменяет прежнего, тот становится участником
async function demote(view, role) {
  for (const prefix of ['member', 'carry']) {
    for await (const { key, value } of view.createReadStream({ gt: prefix + '/', lt: prefix + '0' })) {
      if (value.role === role) await view.put(key, { ...value, role: 'member' })
    }
  }
}

// Код приглашения: z32 от приглашения blind-pairing. Старое приглашение (адрес и ключ сундука, 128 знаков) больше не принимаем
function parseInvite(code) {
  const text = String(code || '').trim()
  if (/^[0-9a-f]{128}$/.test(text)) throw new Error('Это приглашение старого вида: попросите у пригласившего новое')
  let buf
  try {
    buf = z32.decode(text)
    BlindPairing.decodeInvite(buf)
  } catch {
    throw new Error('Приглашение не похоже на приглашение')
  }
  return buf
}

const REJECTED = {
  PAIRING_REJECTED: 'Вас не пустили в сундук',
  INVITE_USED: 'По этому приглашению уже вошли: попросите новое',
  INVITE_EXPIRED: 'Приглашение устарело: попросите новое'
}

class Vault {
  // dir — папка данных этого устройства; onchange(event, data) — события для окна
  constructor(dir, onchange = () => {}, { network = true, own = false, now = Date.now } = {}) {
    this.dir = dir
    // Часы: подставляются в проверках
    this.now = now
    // Личная база: в сеть выходит, только когда у человека есть второе устройство
    this.own = own
    this.network = network && !own
    this.onchange = onchange
    this.store = null
    this.swarm = null
    this.watch = null
    this.wakeup = null
    this.pairing = null
    this.candidate = null
    this.base = null
    // Прежняя эпоха, пока переезд не закончен (см. «Отзыв и эпохи» вверху)
    this.prev = null
    // Базы до prev, которые ещё нужны непереехавшим: [{ base, key, ns, until }], описания — в state.olds
    this.olds = []
    this.migrating = false
    this.carrying = false
    this.revokedNames = []
    this.state = null
    this.blind = null
    this.role = null
    // Заявки на вход, пришедшие на это устройство: ключ журнала → { name, role, invite, resolve, denied }
    this.requests = new Map()
    // Кому на этом устройстве отказали: повторная заявка того же журнала получает отказ сразу
    this.refused = new Set()
    this.rejected = null
    // Лист восстановления: чью тему держим в сети и (на новом устройстве) просьба, которую шлём участникам
    this.sheetSign = null
    this.asking = null
    this.timer = null
    this.admin = {}
    this.title = ''
  }

  get stateFile() {
    return path.join(this.dir, 'state.json')
  }

  readState() {
    try {
      return JSON.parse(fs.readFileSync(this.stateFile, 'utf8'))
    } catch {
      return null
    }
  }

  writeState() {
    if (this.own && this.network) this.state.net = true
    fs.writeFileSync(this.stateFile, JSON.stringify(this.state))
  }

  exists() {
    return this.readState() !== null
  }

  // invite — код приглашения, если сундука на устройстве ещё нет и нужно войти в чужой; name — «Мария, ноутбук».
  // blind — шифрование ключа сундука ключом из пин-кода (Pin.blind).
  // По приглашению сундук открывается не сразу: устройство ждёт, пока его пустят (info().waiting)
  // words — 24 слова листа восстановления вместо приглашения
  // viaOwn — вместо приглашения: код общего сундука придёт из личной базы (link)
  // title — название нового сундука или, с viaOwn, того, которого ждём
  async open(invite = null, { blind, name = '', words = null, viaOwn = false, title = '', again = false } = {}) {
    if (this.base !== null || this.candidate !== null || this.asking !== null) return this.info()
    // Отозвали, или сундук переехал без ключа для этого устройства: базы нет, ждём нового приглашения
    const known = this.readState()
    this.title = (known && known.title) || cleanTitle(title)
    if (this.own) this.network = known ? !!known.net : !!invite
    if (known && (known.revoked || known.orphan)) {
      this.state = known
      this.blind = blind
      return this.info()
    }
    fs.mkdirSync(this.dir, { recursive: true })
    this.blind = blind

    let state = this.readState()
    let fresh = false
    let encryptionKey = null
    if (state === null) {
      if (viaOwn) {
        state = { key: null, joined: false, pending: { own: true, name: cleanName(name) } }
      } else if (words) {
        // Слова на диске — только под ключом из пин-кода
        const sealed = await blind.encrypt(recovery.parseWords(words))
        state = { key: null, joined: false, pending: { sheet: hex(sealed.value), name: cleanName(name) } }
      } else if (invite) {
        parseInvite(invite)
        state = { key: null, joined: false, pending: { invite: String(invite).trim(), name: cleanName(name), again: !!again } }
      } else {
        state = { key: null, joined: true, name: cleanName(name), title: cleanTitle(title) }
        encryptionKey = hex(crypto.randomBytes(32))
        fresh = true
      }
    } else if (state.encryptionKey) {
      // Сундук до пин-кода: ключ отдаём Autobase один раз, он перешифрует его сам
      encryptionKey = state.encryptionKey
    }
    this.state = state
    this.store = new Corestore(path.join(this.dir, 'store'))

    if (state.pending) {
      this.writeState()
      if (state.pending.sheet) await this.startRecovery()
      else if (state.pending.invite) await this.startPairing()
      return this.info()
    }
    await this.openBase(encryptionKey, fresh)
    return this.info()
  }

  startNetwork() {
    if (!this.network || this.swarm) return
    this.wakeup = new Wakeup()
    this.swarm = new Hyperswarm()
    this.swarm.on('connection', (conn) => {
      // Репликации мало: о журнале вошедшего устройства другая сторона узнаёт по протоколу пробуждения.
      // Без этого вход до создателя сундука не доходит (то же в Kot, core/messenger.js)
      const stream = this.store.replicate(conn)
      this.wakeup.addStream(stream)
      this.openSheetChannel(conn)
      this.onchange('peers', this.swarm.connections.size)
      // После close сундука swarm уже null: соединения закрываются позже
      conn.on('close', () => this.swarm && this.onchange('peers', this.swarm.connections.size))
      conn.on('error', () => {})
    })
    this.pairing = new BlindPairing(this.swarm, { poll: 5000 })
    this.watch = watchNetwork(this.swarm, { onreopen: (n) => n < 10 && console.error('сеть молчит, сокет открыт заново, попытка', n) })
  }

  // Код общего сундука из личной базы. Прежний код устарел — переходим на новый
  async link(code) {
    const pending = this.state && this.state.pending
    if (!pending || !pending.own || pending.invite === code) return
    parseInvite(code)
    const { candidate } = this
    this.candidate = null
    if (candidate) await candidate.close().catch(() => {})
    pending.invite = code
    this.writeState()
    await this.startPairing()
    this.onchange('update', this.info())
  }

  // Ждёт ли это устройство код общего сундука из личной базы
  wantsLink() {
    return !!(this.state && this.state.pending && this.state.pending.own)
  }

  // Личная база выходит в сеть: до первого своего устройства она работала без неё
  async goOnline() {
    if (this.network) return
    const blind = this.blind
    await this.closeAll()
    this.network = true
    this.state = this.readState()
    this.writeState()
    await this.open(null, { blind })
  }

  // Личная база отключённого устройства стёрта: завести новую, пустую
  async renew() {
    if (!this.state || !(this.state.revoked || this.state.orphan)) throw new Error('Личные записи на месте: заводить заново не нужно')
    const blind = this.blind
    await this.closeAll()
    fs.rmSync(path.join(this.dir, 'store'), { recursive: true, force: true })
    fs.rmSync(this.stateFile, { force: true })
    this.state = null
    await this.open(null, { blind })
  }

  // Новое устройство с листом: ищет участников сундука по теме листа и просит принять его админом
  async startRecovery() {
    if (!this.network) throw new Error('Восстановление без сети невозможно')
    const { pending } = this.state
    const { value: entropy, rotated } = await this.blind.decrypt({ value: unhex(pending.sheet) })
    if (rotated) {
      pending.sheet = hex((await this.blind.encrypt(entropy)).value)
      this.writeState()
    }
    const key = hex(await Autobase.getLocalKey(this.store))
    this.asking = recovery.createAsk(entropy, key, pending.name)
    this.startNetwork()
    const search = this.swarm.join(recovery.topicOf(this.asking.sign), { server: false, client: true })
    // Участник может появиться позже: ищем заново, пока не ответят
    this.timer = setInterval(() => search.refresh({ server: false, client: true }).catch(() => {}), 15 * 1000)
  }

  async onSheetAnswer(sealed) {
    const asking = this.asking
    if (!asking || asking.done) return
    const text = boxOpen(sealed, asking.box.pk, asking.box.sk)
    if (text === null) return
    const { key, encryptionKey } = JSON.parse(text)
    if (!isKey(key) || !isKey(encryptionKey)) return
    asking.done = true
    clearInterval(this.timer)
    await this.swarm.leave(recovery.topicOf(asking.sign)).catch(() => {})
    this.state = { key, joined: false }
    this.writeState()
    await this.openBase(encryptionKey, false)
    this.asking = null
    this.onchange('update', this.info())
  }

  openSheetChannel(conn) {
    const fail = (err) => console.error('recovery', err.message)
    if (this.asking && !this.asking.done)
      recovery.openChannel(conn, this.asking.sign, { ask: this.asking.ask, onanswer: (sealed) => this.onSheetAnswer(sealed).catch(fail) })
    else if (this.sheetSign) recovery.openChannel(conn, this.sheetSign, { onask: (ask, reply) => this.onSheetAsk(ask, reply).catch(fail) })
  }

  // Просьба с листом пришла на это устройство: записать в базу и отдать ключ сундука
  async onSheetAsk(ask, reply) {
    if (!this.base || !(await this.accepted())) return
    const view = this.base.view
    // Сундук уже переехал, а это устройство ещё нет: отсюда отдавать нечего
    if ((await view.get('meta/moved')) !== null) return
    const sheet = await view.get('meta/recovery')
    if (sheet === null || !recovery.verifyAsk(sheet.value.sign, ask)) return
    if (!sheet.value.used.includes(ask.key)) {
      await this.base.append({ type: 'recovery.claim', key: ask.key, name: cleanName(ask.name), sig: ask.sig })
      await this.base.update()
    }
    if ((await this.base.view.get('device/' + ask.key)) === null) return
    reply(boxSeal(unhex(ask.box), JSON.stringify({ key: hex(this.base.key), encryptionKey: hex(this.base.encryptionKey) })))
  }

  // Держать в сети тему действующего листа
  async syncSheet() {
    const sheet = await this.base.view.get('meta/recovery')
    const sign = sheet && (await this.base.view.get('device/' + hex(this.base.local.key))) !== null ? sheet.value.sign : null
    if (sign === this.sheetSign) return
    const prev = this.sheetSign
    this.sheetSign = sign
    if (prev) await this.swarm.leave(recovery.topicOf(prev)).catch(() => {})
    if (sign === null) return
    for (const conn of this.swarm.connections) this.openSheetChannel(conn)
    this.swarm.join(recovery.topicOf(sign), { server: true, client: false })
  }

  // Отметка «на связи» раз в день. Сразу — если висит заявка на права админа, которую я снимаю (админ, для второго
  // помощника — и первый), ещё не видел или уже могу заверить
  async ensureAlive() {
    const me = hex(this.base.local.key)
    const view = this.base.view
    if ((await view.get('device/' + me)) === null) return
    const now = this.now()
    const last = await view.get('alive/' + me)
    let due = last === null || now - last.value.at >= DAY
    const claim = await view.get('meta/claim')
    if (claim !== null && (await personOf(view, claim.value.by)) !== (await personOf(view, me))) {
      const seen = claim.value.seen[me]
      due = due || this.role === 'admin' || (this.role === 'helper' && claim.value.role === 'helper2')
      due = due || seen === undefined || (!claim.value.witness && now - seen >= CLAIM_WAIT)
    }
    if (!due) return
    await this.base.append({ type: 'alive', at: now })
    await this.base.update()
  }

  // Новичок: по коду находит в сети участников сундука и ждёт ответа. Ключ сундука приходит только после «Пустить»
  async startPairing() {
    if (!this.network) throw new Error('Вход по приглашению без сети невозможен')
    this.startNetwork()
    const localKey = await Autobase.getLocalKey(this.store)
    const userData = b4a.from(JSON.stringify({ key: hex(localKey), name: this.state.pending.name }))
    this.rejected = null
    this.candidate = this.pairing.addCandidate({
      invite: parseInvite(this.state.pending.invite),
      userData,
      onadd: async (result) => {
        this.candidate = null
        this.state = { key: hex(result.key), joined: false }
        this.writeState()
        await this.openBase(hex(result.encryptionKey), false)
        this.onchange('update', this.info())
      }
    })
    // Пригласивший мог объявиться в сети позже, чем мы его искали, а сам blind-pairing ищет один раз: повторяем
    const search = this.swarm.join(this.candidate.discoveryKey, { server: false, client: true })
    clearInterval(this.timer)
    this.timer = setInterval(() => search.refresh({ server: false, client: true }).catch(() => {}), 3 * 1000)
    this.candidate.request.on('rejected', (err) => {
      this.rejected = REJECTED[err && err.code] || 'Вход не удался: ' + ((err && err.message) || err)
      this.onchange('update', this.info())
    })
  }

  // Хранилище базы: первая — корень, дальше — пространства имён того же Corestore (у каждой базы свой журнал).
  // Каждой базе — своя сессия: Autobase при закрытии закрывает и переданное хранилище, а закрытие общего
  // закрыло бы и соседнюю базу (старую закрываем, когда переезд закончен)
  storeFor(ns) {
    return ns ? this.store.namespace('epoch-' + ns) : this.store.session()
  }

  openEpochBase({ key = null, encryptionKey = null, ns = null }) {
    return openBase(this.storeFor(ns), {
      key: key ? unhex(key) : null,
      encryptionKey: encryptionKey ? unhex(encryptionKey) : null,
      blindEncryption: this.blind,
      wakeup: this.wakeup,
      apply
    })
  }

  // Номер эпохи сундука — из первой записи базы (у баз до отзывов — 0)
  epoch() {
    return this.epochNo || 0
  }

  async openBase(encryptionKey, fresh) {
    const state = this.state
    clearInterval(this.timer)
    // Отметка «на связи» и срок заявки зависят от часов, а не только от обновлений базы
    if (this.network) this.timer = setInterval(() => this.settle().catch((err) => console.error('settle', err.message)), 60 * 60 * 1000)
    this.startNetwork()
    const base = await this.openEpochBase({ key: state.key, encryptionKey, ns: state.ns || null })
    const migrated = !!state.encryptionKey
    const { encryptionKey: _old, pending: _pending, ...keep } = state
    this.state = { ...keep, key: hex(base.key) }
    this.writeState()
    // Сундук до пин-кода: открытый ключ ещё лежит в старых файлах базы. Уплотняем её сразу, чтобы их не осталось
    if (migrated) await this.store.storage.compact({ reclaim: true })

    if (fresh) await base.append({ type: 'init', name: state.name || '', ...(state.title ? { title: state.title } : {}) })
    this.attach(base)
    await this.refreshRole()
    // Сундук до ролей: админ включает их, и вход по старому приглашению закрывается
    if (this.role === 'admin' && (await base.view.get('meta/roles')) === null) await base.append({ type: 'roles.on' })

    if (this.state.prev) this.attachPrev(await this.openEpochBase({ key: this.state.prev.key, ns: this.state.prev.ns || null }))
    for (const old of this.state.olds || []) this.attachOld(old, await this.openEpochBase({ key: old.key, ns: old.ns || null }))
    await this.settle()
  }

  // База становится нынешней: на её обновления — роль, заявки, ящик, переезд
  attach(base) {
    this.base = base
    base.on('update', () => {
      if (base !== this.base) return
      this.settle().catch((err) => console.error('settle', err.message))
    })
    if (!this.network) return
    this.pairing.addMember({ discoveryKey: crypto.discoveryKey(base.key), onadd: (request) => this.onRequest(request) })
    this.swarm.join(base.discoveryKey)
  }

  attachOld(about, base) {
    this.olds.push({ ...about, base })
    base.on('update', () => {
      if (!this.olds.some((o) => o.base === base)) return
      this.settle().catch((err) => console.error('settle', err.message))
    })
    if (this.network) this.swarm.join(base.discoveryKey)
  }

  attachPrev(base) {
    this.prev = base
    base.on('update', () => {
      // Из прежней она может стать одной из старших (olds)
      if (base !== this.prev && !this.olds.some((o) => o.base === base)) return
      this.settle().catch((err) => console.error('settle', err.message))
    })
    if (this.network) this.swarm.join(base.discoveryKey)
  }

  // Всё, что делается после обновления баз, — по очереди, без наложений
  settle() {
    // Ошибка одного прохода не должна останавливать следующие: цепочка продолжается после catch
    this.settling = (this.settling || Promise.resolve()).catch(() => {}).then(() => this.settleOnce())
    return this.settling
  }

  async settleOnce() {
    if (!this.base) return
    if (!this.state.joined && this.base.writable) {
      this.state.joined = true
      this.writeState()
    }
    await this.refreshRole()
    if (this.network) {
      if (await this.checkRevoked()) return
      await this.ensureBox()
      await this.followMove()
      if (!this.base) return
      await this.settlePrev()
      // Прав админа и листа в личной базе нет: там все устройства — одного человека
      if (!this.own) {
        await this.ensureAlive()
        await this.syncSheet()
      }
      await this.refreshRole()
    }
    this.settleRequests().catch(() => {})
    this.onchange('update', this.info())
  }

  // Меня отозвали: стираю общий сундук с диска. Личный (своя папка) и пин-код остаются
  async checkRevoked() {
    let revoked = await this.base.view.get('revoked/' + hex(this.base.local.key))
    // Сюда я ещё не переехал: отзыв записан на журнал, с которым меня приняли в прежней базе
    if (revoked === null && this.prev && !(await this.seated())) {
      const seat = hex(this.prev.local.key)
      revoked = (await this.base.view.get('revoked/' + seat)) || (await this.prev.view.get('revoked/' + seat))
    }
    if (revoked === null) return false
    await this.wipe({ revoked: { at: revoked.value.at || Date.now() } })
    this.onchange('update', this.info())
    return true
  }

  // Принят ли я в нынешней базе
  async seated() {
    return (await this.base.view.get('device/' + hex(this.base.local.key))) !== null
  }

  // Ящик устройства: пара ключей, которой запечатывают ключ новой эпохи. Открытый ключ — в базе, секрет — в state.json
  // под ключом сундука
  async ensureBox() {
    const me = hex(this.base.local.key)
    if ((await this.base.view.get('device/' + me)) === null) return
    let box = this.state.box
    if (!box || box.for !== this.state.key) {
      const pk = b4a.alloc(sodium.crypto_box_PUBLICKEYBYTES)
      const sk = b4a.alloc(sodium.crypto_box_SECRETKEYBYTES)
      sodium.crypto_box_keypair(pk, sk)
      box = { pk: hex(pk), sk: hex(secretSeal(sk, this.base.encryptionKey)), for: this.state.key }
      this.state.box = box
      this.writeState()
    }
    const mine = await this.base.view.get('box/' + me)
    if (mine === null || mine.value.pk !== box.pk) await this.base.append({ type: 'device.box', pk: box.pk })
  }

  boxKeys() {
    const box = this.state.box
    if (!box) return null
    const sk = secretOpen(b4a.from(box.sk, 'hex'), this.base.encryptionKey)
    return sk ? { pk: b4a.from(box.pk, 'hex'), sk } : null
  }

  // Сундук переехал (epoch.moved): открываю новую базу своей печатью и прошусь туда через старую
  async followMove() {
    const moved = await this.base.view.get('meta/moved')
    if (moved === null) return
    const me = hex(this.base.local.key)
    if (moved.value.by === me) return
    // Не успел переехать сюда, или приняли, пока сундук уезжал дальше, — печать на журнал, с которым меня приняли раньше
    const mine = await this.base.view.get('member/' + me)
    const before = this.prev && !(await this.seated()) ? hex(this.prev.local.key) : mine && mine.value.was
    const seal = moved.value.seals[me] || (before && moved.value.seals[before])
    const keys = this.boxKeys()
    const text = seal && keys ? boxOpen(seal, keys.pk, keys.sk) : null
    if (text === null) {
      // Ключа для меня не оставили: устройство без ящика (не обновилось вовремя) — только новое приглашение
      await this.wipe({ orphan: { at: Date.now() } })
      return
    }
    const { key, encryptionKey } = JSON.parse(text)
    await this.moveTo({ key, encryptionKey, ns: key.slice(0, 16), joined: false })
  }

  // Перейти в эпоху: новая база становится нынешней, прежняя остаётся открытой до конца переезда.
  // Если в прежнюю меня так и не приняли, она больше не нужна: остаётся та, где приняли
  async moveTo({ key = null, encryptionKey, ns, joined, hold = false }) {
    const old = this.base
    const keys = this.boxKeys()
    const next = await this.openEpochBase({ key, encryptionKey, ns })
    const passing = this.prev !== null && !(await this.seated())
    const olds = this.state.olds || []
    if (this.prev && !passing) {
      if (can.invite(this.role)) {
        const about = { key: this.state.prev.key, ns: this.state.prev.ns, until: this.state.prev.until || 0 }
        olds.push(about)
        this.olds.push({ ...about, base: this.prev })
        this.prev = null
      } else await this.closePrev()
    }
    // Секрет ящика — под ключ новой эпохи; открытый ключ тот же
    const box = keys ? { pk: hex(keys.pk), sk: hex(secretSeal(keys.sk, next.encryptionKey)), for: hex(next.key) } : null
    const was = [...(this.state.was || []), hex(old.key)].slice(-50)
    this.state = {
      key: hex(next.key),
      joined,
      ns,
      box,
      was,
      person: this.state.person,
      title: this.state.title,
      prev: passing ? this.state.prev : { key: hex(old.key), ns: this.state.ns || null },
      olds
    }
    this.writeState()
    if (hold) {
      this.state.prev.until = this.now() + REVOKED_HOLD
      this.writeState()
    }
    if (!passing) this.attachPrev(old)
    this.attach(next)
    if (passing) {
      if (this.swarm) await this.swarm.leave(old.discoveryKey).catch(() => {})
      await old.close()
    }
    await this.refreshRole()
    return next
  }

  // Переезд не закончен, пока меня не приняли в новой; админ и помощник держат прежнюю базу, пока там есть непереехавшие,
  // и принимают их по epoch.join
  async settlePrev() {
    if (!this.prev) return this.settleOlds()
    await this.prev.update()
    const me = hex(this.base.local.key)
    const accepted = await this.seated()
    // Приняли только что: роль ещё прежняя, а по ней решаем, держать ли прежнюю базу
    if (accepted) this.role = await roleOf(this.base.view, me)
    if (!accepted && !this.migrating) {
      // Попроситься в нынешнюю базу: здесь, а не сразу после moveTo, чтобы обрыв между ними не оставил снаружи
      const asked = await this.prev.view.get('join/' + hex(this.prev.local.key))
      if (asked === null || asked.value.key !== me) await this.prev.append({ type: 'epoch.join', key: me, to: hex(this.base.key) })
    }
    if (accepted && !this.migrating && can.invite(this.role)) await this.admitFrom(this.prev)
    let carrying = false
    for await (const _ of this.base.view.createReadStream({ gt: 'carry/', lt: 'carry0', limit: 1 })) carrying = true
    this.carrying = !accepted || (can.invite(this.role) && carrying)
    if (!this.carrying && (this.state.prev.until || 0) <= this.now()) {
      await this.closePrev()
      delete this.state.prev
      this.writeState()
    }
    await this.settleOlds()
  }

  // Принять тех, кто просится в нынешнюю базу из прежней
  async admitFrom(prev) {
    const now = hex(this.base.key)
    const moved = await prev.view.get('meta/moved')
    for await (const { key, value } of prev.view.createReadStream({ gt: 'join/', lt: 'join0' })) {
      let old = key.slice('join/'.length)
      // Просился в базу, из которой сундук уже уехал: дойдёт до нынешней — попросится снова
      if ((value.to || (moved && moved.value.key)) !== now) continue
      // Приняли там, когда сундук уже уезжал: сюда он едет под журналом, что был до того
      if ((await this.base.view.get('carry/' + old)) === null) {
        const member = await prev.view.get('member/' + old)
        old = member && member.value.was
      }
      if (!old || (await this.base.view.get('carry/' + old)) === null) continue
      if ((await this.base.view.get('device/' + value.key)) !== null) continue
      await this.base.append({ type: 'epoch.admit', old, key: value.key })
    }
  }

  // Базы старше прежней: нужны, пока через них идёт кто-то из непереехавших или пока отозванные не узнали об отзыве
  async settleOlds() {
    // Пока не приняли, вид новой базы может быть ещё не загружен: по нему не решить, кто не переехал
    if (this.olds.length === 0 || this.migrating || !(await this.seated())) return
    const keep = []
    const invites = can.invite(this.role)
    for (const old of [...this.olds]) {
      const { base, until } = old
      await base.update()
      if (invites) await this.admitFrom(base)
      let needed = until > this.now()
      if (invites && !needed)
        for await (const { key } of this.base.view.createReadStream({ gt: 'carry/', lt: 'carry0' })) {
          const id = key.slice('carry/'.length)
          if ((await base.view.get('device/' + id)) !== null || (await base.view.get('carry/' + id)) !== null) needed = true
        }
      if (needed) keep.push(old)
    }
    if (keep.length === this.olds.length) return
    const gone = this.olds.filter((o) => !keep.includes(o))
    this.olds = keep
    this.state.olds = keep.map(({ key, ns, until }) => ({ key, ns, until }))
    this.writeState()
    for (const { base } of gone) {
      if (this.swarm) await this.swarm.leave(base.discoveryKey).catch(() => {})
      await base.close()
    }
  }

  async closePrev() {
    const prev = this.prev
    this.prev = null
    if (!prev) return
    if (this.swarm) await this.swarm.leave(prev.discoveryKey).catch(() => {})
    await prev.close()
  }

  // Отозвать устройство: отметка в нынешней базе и переезд сундука в новую эпоху без него
  // all — все устройства этого человека
  async revoke(key, all = false) {
    await this.base.update()
    await this.refreshRole()
    if (!can.invite(this.role)) throw new Error('Отзывают админ и помощник')
    const me = hex(this.base.local.key)
    if (key === me) throw new Error('Себя отозвать нельзя')
    const carried = await this.base.view.get('carry/' + key)
    const target = carried !== null ? carried.value.role : await roleOf(this.base.view, key)
    if (target === null) throw new Error('Такого устройства в сундуке нет')
    const person = await personOf(this.base.view, key)
    const mine = person === (await personOf(this.base.view, me))
    if (!mine && target === 'admin') throw new Error('Админа отозвать нельзя')
    if (!mine && target.startsWith('helper') && !can.admin(this.role)) throw new Error('Помощника отзывает только админ')
    const keys = []
    const names = []
    for (const m of await this.members()) {
      if (m.me || (m.key !== key && !(all && m.person === person))) continue
      keys.push(m.key)
      names.push(m.name || m.key.slice(0, 8))
    }
    for (const k of keys) await this.base.append({ type: 'member.revoke', key: k, at: Date.now() })
    await this.base.update()
    for (const k of keys) if ((await this.base.view.get('revoked/' + k)) === null) throw new Error('Отзыв не применился')
    // Непереехавший, включившись, первой увидит ту базу, где его приняли: отметка нужна и там
    for (const base of [this.prev, ...this.olds.map((o) => o.base)])
      for (const k of keys) if (base && (await base.view.get('device/' + k)) !== null) await base.append({ type: 'member.revoke', key: k, at: Date.now() })
    return this.migrate({ revoked: names })
  }

  // Переезд сундука в новую эпоху: после отзыва и при передаче прав админа (handover: я становлюсь админом,
  // прежний админ — участником, его лист восстановления больше не действует)
  async migrate(options) {
    this.migrating = true
    try {
      // Начатый проход мог принимать непереехавшего: пусть закончит, пока я не решил, кто где
      await (this.settling || Promise.resolve()).catch(() => {})
      return await this.migrateNow(options)
    } finally {
      this.migrating = false
    }
  }

  // Ящик непереехавшего: в carry, а у перенесённых версиями до 0.0.26 — в прежних базах
  async boxOf(id) {
    const own = await this.base.view.get('box/' + id)
    if (own !== null) return own.value.pk
    const carried = await this.base.view.get('carry/' + id)
    if (carried !== null && carried.value.box) return carried.value.box
    for (const base of [this.prev, ...this.olds.map((o) => o.base)]) {
      const box = base ? await base.view.get('box/' + id) : null
      if (box !== null) return box.value.pk
    }
    return null
  }

  async migrateNow({ revoked = [], handover = false }) {
    const me = hex(this.base.local.key)
    // Кто остаётся и с какими ролями; записи — как есть, кроме удалённых навсегда (их в виде уже нет)
    const old = this.base
    const myPerson = await personOf(old.view, me)
    const members = []
    const seals = {}
    // Права приняты: мои остальные устройства — тоже админские, прежний админ — участник
    const roleNow = (role, person) => (!handover ? role : person === myPerson ? 'admin' : role === 'admin' ? 'member' : role)
    for await (const { key: k } of old.view.createReadStream({ gt: 'device/', lt: 'device0' })) {
      const id = k.slice('device/'.length)
      if (id === me) continue
      const m = await old.view.get('member/' + id)
      const role = await roleOf(old.view, id)
      const alive = await old.view.get('alive/' + id)
      const person = await personOf(old.view, id)
      members.push({
        old: id,
        role: roleNow(role, person),
        name: m ? m.value.name : '',
        alive: alive ? alive.value.at : null,
        ...ownOf(m ? m.value : {}),
        person,
        box: await this.boxOf(id)
      })
    }
    // Кто не успел переехать ещё сюда: едет дальше под прежним журналом
    for await (const { key: k, value } of old.view.createReadStream({ gt: 'carry/', lt: 'carry0' })) {
      const id = k.slice('carry/'.length)
      const person = value.person || id
      members.push({ old: id, role: roleNow(value.role, person), name: value.name, alive: value.alive, ...ownOf(value), person, box: await this.boxOf(id) })
    }
    const init = await old.view.get('meta/init')
    const settings = await old.view.get('meta/settings')
    const sheet = await old.view.get('meta/recovery')
    const entries = []
    for await (const { value } of old.view.createReadStream({ gt: 'entry/', lt: 'entry0' })) {
      const clash = await old.view.get('clash/' + value.id)
      entries.push(clash === null ? value : { ...value, lost: clash.value.lost })
    }
    const past = []
    for await (const { value } of old.view.createReadStream({ gt: 'history/', lt: 'history0' })) past.push(value)
    const stars = await this.stars()
    const title = await old.view.get('meta/name')
    const vaults = await this.ownVaults()
    const ident = await old.view.get('meta/ident')
    const tabs = await this.storedTabs()
    const mine = await old.view.get('member/' + me)
    const myRole = handover ? 'admin' : this.role
    const encryptionKey = hex(crypto.randomBytes(32))
    const epoch = this.epoch() + 1
    const next = await this.moveTo({ encryptionKey, ns: hex(crypto.randomBytes(8)), joined: true, hold: revoked.length > 0 })
    await next.append({
      type: 'epoch.init',
      epoch,
      prev: hex(old.key),
      role: myRole,
      name: mine ? mine.value.name : '',
      title: title ? title.value.name : '',
      ...ownOf(mine ? mine.value : {}),
      person: myPerson,
      members,
      tabs,
      revoked,
      handover: handover || !!(init && init.value.handover),
      alive: this.now(),
      months: settings ? settings.value.months : DEFAULT_MONTHS,
      recovery: sheet && !handover ? sheet.value : null
    })
    for (let i = 0; i < entries.length; i += 100) await next.append({ type: 'epoch.carry', entries: entries.slice(i, i + 100) })
    for (let i = 0; i < past.length; i += 100) await next.append({ type: 'epoch.history', items: past.slice(i, i + 100) })
    for (let i = 0; i < stars.length; i += 200) await next.append({ type: 'star', ids: stars.slice(i, i + 200), on: true })
    if (ident !== null) await next.append({ type: 'own.ident', seed: ident.value.seed })
    for (const v of vaults) await next.append(v.gone ? { type: 'own.gone', id: v.id } : { type: 'own.vault', ...v })
    await next.update()
    const sealed = JSON.stringify({ key: hex(next.key), encryptionKey })
    for (const m of members) if (m.box) seals[m.old] = boxSeal(b4a.from(m.box, 'hex'), sealed)
    await old.append({ type: 'epoch.moved', key: hex(next.key), epoch, seals })
    await old.update()
    await this.settle()
    return { moved: members.filter((m) => seals[m.old]).length, left: members.filter((m) => !seals[m.old]).map((m) => m.name) }
  }

  // Срок молчания админа, после которого помощник может заявить права: 3, 6, 12 месяцев или 0 — не передавать
  async setHandover(months) {
    if (!can.admin(this.role)) throw new Error('Срок передачи прав меняет админ')
    if (!HANDOVER_MONTHS.includes(months)) throw new Error('Нет такого срока')
    await this.base.append({ type: 'settings', months })
    await this.base.update()
    await this.settle()
    return true
  }

  // Помощник заявляет права админа: видят все, через 14 дней — confirmClaim
  async claim() {
    await this.base.update()
    await this.refreshRole()
    if (!this.admin.canClaim) throw new Error('Заявить права пока нельзя: срок молчания админа не прошёл')
    await this.base.append({ type: 'claim', at: this.now() })
    await this.base.update()
    if ((await this.base.view.get('meta/claim')) === null) throw new Error('Заявка не применилась')
    await this.settle()
    return true
  }

  async confirmClaim() {
    await this.base.update()
    await this.refreshRole()
    const me = hex(this.base.local.key)
    const claim = await this.base.view.get('meta/claim')
    if (claim === null || claim.value.by !== me) throw new Error('Заявки нет: админ вернулся')
    if (this.now() - claim.value.at < CLAIM_WAIT) throw new Error('Четырнадцать дней ещё не прошли')
    await this.base.append({ type: 'claim.confirm', at: this.now() })
    await this.base.update()
    const after = await this.base.view.get('meta/claim')
    if (after === null || !after.value.confirmed) throw new Error('Нужен свидетель: ни один другой участник ещё не был в сети через 14 дней после заявки')
    return this.migrate({ handover: true })
  }

  // Новый лист восстановления: слова показываются один раз, прежний лист перестаёт действовать
  async createSheet() {
    await this.refreshRole()
    if (!can.admin(this.role)) throw new Error('Лист восстановления делает админ')
    const { words, sign } = recovery.createSheet()
    await this.base.append({ type: 'recovery.set', sign })
    await this.base.update()
    const sheet = await this.base.view.get('meta/recovery')
    if (sheet === null || sheet.value.sign !== sign) throw new Error('Лист не записался')
    await this.settle()
    return { words }
  }

  // Отозванное устройство (или оставшееся без ключа после переезда) входит заново по новому приглашению.
  // Пин-код и личные записи остаются
  async rejoin(invite, { blind, name }) {
    if (!this.state || !(this.state.revoked || this.state.orphan)) throw new Error('Сундук на этом устройстве есть: входить заново не нужно')
    parseInvite(invite)
    const { title } = this
    await this.closeAll()
    fs.rmSync(path.join(this.dir, 'store'), { recursive: true, force: true })
    fs.rmSync(this.stateFile, { force: true })
    this.state = null
    return this.open(invite, { blind, name, title, again: true })
  }

  // Стереть общий сундук с диска (отозвали, или переезд без ключа для меня). Личная база — в своей папке, её не трогаем
  async wipe(mark) {
    const { title, person } = this.state
    await this.closeAll()
    fs.rmSync(path.join(this.dir, 'store'), { recursive: true, force: true })
    // person — чтобы не попросить этот сундук у своего другого компьютера снова
    this.state = { ...mark, title, person }
    this.writeState()
  }

  async refreshRole() {
    if (!this.base) return
    this.role = await roleOf(this.base.view, hex(this.base.local.key))
    const init = await this.base.view.get('meta/init')
    this.revokedNames = init && init.value.revoked ? init.value.revoked : []
    this.epochNo = init && init.value.epoch ? init.value.epoch : 0
    await this.refreshTitle()
    if (this.network) await this.refreshAdmin(init)
  }

  // Название и свой person держим и в state.json: они нужны, когда базы уже нет (отозвали)
  async refreshTitle() {
    const name = await this.base.view.get('meta/name')
    const me = hex(this.base.local.key)
    const person = this.role === null ? this.state.person : await personOf(this.base.view, me)
    this.title = name ? name.value.name : this.title
    if (this.state.title === this.title && this.state.person === person) return
    this.state.title = this.title
    this.state.person = person
    this.writeState()
  }

  // Кто я в этом сундуке: одно и то же на всех моих компьютерах, до приёма — null
  person() {
    return (this.state && this.state.person) || null
  }

  // Это ли база сундука, нынешняя или прежняя
  knows(key) {
    return !!this.state && (this.state.key === key || (this.state.was || []).includes(key))
  }

  async setTitle(title) {
    await this.refreshRole()
    if (!can.admin(this.role)) throw new Error('Название сундука меняет админ')
    if (!cleanTitle(title)) throw new Error('У сундука нужно название')
    await this.base.append({ type: 'vault.name', name: cleanTitle(title) })
    await this.base.update()
    await this.settle()
    return true
  }

  // Личная база: сундуки человека, [{ id, key, epoch, name }] или { id, gone }
  async ownVaults() {
    const out = []
    for await (const { key, value } of this.base.view.createReadStream({ gt: 'vault/', lt: 'vault0' })) out.push({ id: key.slice('vault/'.length), ...value })
    return out
  }

  // Всё про права админа для окна: срок, заявка, лист, восстановление
  async refreshAdmin(init) {
    const view = this.base.view
    const me = hex(this.base.local.key)
    const now = this.now()
    const settings = await view.get('meta/settings')
    const sheet = await view.get('meta/recovery')
    const recovered = await view.get('meta/recovered')
    const claim = await view.get('meta/claim')
    const devices = await peopleCount(view)
    let claimInfo = null
    if (claim !== null) {
      const { by, at, witness } = claim.value
      const member = await view.get('member/' + by)
      claimInfo = {
        name: member ? member.value.name : '',
        mine: by === me,
        at,
        readyAt: at + CLAIM_WAIT,
        ready: now - at >= CLAIM_WAIT,
        witness: !!witness || devices <= 2,
        // Часы помощника спешат: заявка из будущего
        ahead: at - now > 10 * 60 * 1000
      }
    }
    // Прежнее устройство админа после восстановления по листу — пока оно в сундуке
    const oldThere = recovered !== null && recovered.value.old && (await view.get('device/' + recovered.value.old)) !== null
    this.admin = {
      months: settings ? settings.value.months : DEFAULT_MONTHS,
      devices,
      claim: claimInfo,
      canClaim: claim === null && (await mayClaim(view, this.role, now)),
      sheet: sheet !== null,
      needHelper: this.role === 'admin' && !!(init && init.value.handover) && (await holderOf(view, 'helper')) === null,
      recovered: oldThere ? { key: recovered.value.key, name: recovered.value.name, oldName: recovered.value.oldName, oldMe: recovered.value.old === me } : null
    }
  }

  // Заявка новичка пришла на это устройство. Если его уже пустили (здесь или на другом устройстве) — отдаём ключ.
  // Иначе ждём «Пустить» или «Отказать»; заявку видят админ и помощник, остальные устройства только передают ответ
  async onRequest(request) {
    // Приглашение могли создать только что на другом устройстве: новичок спрашивает каждого один раз, поэтому ждём до минуты
    let invite = null
    for (let i = 0; i < 60; i++) {
      if (!this.base) return
      await this.base.update()
      invite = await this.base.view.get('invite/' + hex(request.inviteId))
      if (invite !== null) break
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    if (invite === null || !this.base) return
    let data
    try {
      request.open(unhex(invite.value.publicKey))
      data = JSON.parse(b4a.toString(request.userData))
    } catch {
      return
    }
    if (!isKey(data.key)) return
    if (this.refused.has(data.key)) return request.deny({ status: 1 })
    const confirm = () => request.confirm({ key: this.base.key, encryptionKey: this.base.encryptionKey })
    if ((await this.base.view.get('member/' + data.key)) !== null && invite.value.used === data.key) return confirm()
    if (invite.value.used !== null) return request.deny({ status: 2 })
    if (invite.value.expires && invite.value.expires < Date.now()) return request.deny({ status: 3 })

    const own = invite.value.role === 'own'
    const mine = own && (await personOf(this.base.view, hex(this.base.local.key))) === invite.value.person
    // Код общего сундука своё устройство взяло из личной базы, а туда его уже пустили: второй раз не спрашиваем
    if (mine && !this.own) {
      await this.base.append({ type: 'own.add', key: data.key, invite: hex(request.inviteId), name: cleanName(data.name) })
      await this.base.update()
      if ((await this.base.view.get('member/' + data.key)) !== null) return confirm()
      return request.deny({ status: 2 })
    }
    let pending = this.requests.get(data.key)
    if (!pending) {
      pending = { key: data.key, name: cleanName(data.name), role: invite.value.role, own, mine, invite: hex(request.inviteId), denied: false, waiters: [] }
      this.requests.set(data.key, pending)
      this.onchange('requests', this.requestList())
    }
    // Заявка висит, пока её не решат; через 15 минут новичок спросит снова
    await new Promise((resolve) => {
      pending.waiters.push(resolve)
      setTimeout(resolve, 15 * 60 * 1000)
    })
    if (pending.denied) return request.deny({ status: 1 })
    const member = await this.base.view.get('member/' + data.key)
    if (member !== null) return confirm()
  }

  // После обновления базы: заявки, по которым уже пустили, отпускаем — ответ уйдёт новичку
  async settleRequests() {
    for (const [key, pending] of this.requests) {
      if ((await this.base.view.get('member/' + key)) === null && !pending.denied) continue
      this.requests.delete(key)
      for (const resolve of pending.waiters) resolve()
      this.onchange('requests', this.requestList())
    }
  }

  requestList() {
    return [...this.requests.values()].filter((r) => !r.denied && (r.own ? r.mine : can.invite(this.role))).map(({ key, name, role }) => ({ key, name, role }))
  }

  async invite(role) {
    await this.base.update()
    await this.refreshRole()
    if (!can.invite(this.role)) throw new Error('Приглашать могут админ и помощник')
    if (!['helper', 'member', 'viewer'].includes(role)) throw new Error('Нет такой роли')
    if (role === 'helper' && !can.admin(this.role)) throw new Error('Помощника приглашает только админ')
    const expires = Date.now() + INVITE_TTL
    const { id, invite, publicKey } = BlindPairing.createInvite(this.base.key, { expires })
    await this.base.append({ type: 'member.invite', id: hex(id), publicKey: hex(publicKey), role, expires })
    await this.base.update()
    return { code: z32.encode(invite), role, expires }
  }

  // Приглашение для своего устройства: даёт любой участник, роль у устройства будет его
  async inviteOwn() {
    await this.base.update()
    const expires = Date.now() + INVITE_TTL
    const { id, invite, publicKey } = BlindPairing.createInvite(this.base.key, { expires })
    await this.base.append({ type: 'own.invite', id: hex(id), publicKey: hex(publicKey), expires })
    await this.base.update()
    if ((await this.base.view.get('invite/' + hex(id))) === null) throw new Error('Устройство ещё не принято в сундук')
    return { code: z32.encode(invite), expires }
  }

  // Журнал этого устройства в нынешней эпохе
  localKey() {
    return hex(this.base.local.key)
  }

  // Личная база: ключ, которым я ставлю знак в сундуках
  async ident() {
    if ((await this.base.view.get('meta/ident')) === null) await this.note({ type: 'own.ident', seed: hex(crypto.randomBytes(32)) })
    return crypto.keyPair(unhex((await this.base.view.get('meta/ident')).value.seed))
  }

  // Поставить свой знак в этом сундуке, если его ещё нет
  async sign(ident) {
    const me = hex(this.base.local.key)
    const member = await this.base.view.get('member/' + me)
    const pk = hex(ident.publicKey)
    if (member !== null && member.value.mark === pk) return
    await this.note({ type: 'member.mark', pk, sig: hex(crypto.sign(markOf(await personOf(this.base.view, me)), ident.secretKey)) })
  }

  // Могу ли я отозвать человека с этой ролью (не себя): то же правило, что в apply
  mayRevoke(role) {
    return can.invite(this.role) && role !== 'admin' && (can.admin(this.role) || !role.startsWith('helper'))
  }

  // Запись о своих устройствах (own.*)
  async note(op) {
    await this.base.append(op)
    await this.base.update()
  }

  async admit(key) {
    const pending = this.requests.get(key)
    if (!pending) throw new Error('Заявки уже нет: новичок отменил вход или её решили на другом устройстве')
    if (pending.own ? !pending.mine : !can.invite(this.role)) throw new Error('Пускать могут админ и помощник')
    await this.base.append({ type: pending.own ? 'own.add' : 'member.add', key, invite: pending.invite, name: pending.name })
    await this.base.update()
    if ((await this.base.view.get('member/' + key)) === null) throw new Error('Не получилось: приглашение уже использовано')
    await this.settleRequests()
    return true
  }

  async refuse(key) {
    const pending = this.requests.get(key)
    if (!pending) return true
    pending.denied = true
    this.refused.add(key)
    await this.settleRequests()
    return true
  }

  async setRole(key, role) {
    if (!can.admin(this.role)) throw new Error('Роли меняет админ')
    await this.base.append({ type: 'member.role', key, role })
    await this.base.update()
    if ((await roleOf(this.base.view, key)) !== role) throw new Error('Роль не поменялась')
    return true
  }

  async setName(name) {
    await this.base.append({ type: 'member.name', name: cleanName(name) })
    await this.base.update()
    return true
  }

  // Участники: принятые устройства с ролями. Устройства до ролей без имени — «участник», создатель — «админ»
  async members() {
    await this.base.update()
    const me = hex(this.base.local.key)
    const out = []
    for await (const { key } of this.base.view.createReadStream({ gt: 'device/', lt: 'device0' })) {
      const id = key.slice('device/'.length)
      const member = await this.base.view.get('member/' + id)
      const { name = '', person = id, shared = null, want = false, seats = {}, wishes = [], mark = null } = member ? member.value : {}
      out.push({ key: id, role: await roleOf(this.base.view, id), name, me: id === me, person, mark, shared, want, seats, wishes })
    }
    // Ещё не переехали в эту эпоху: роль и имя перенесены, устройство примут, когда оно появится в сети
    for await (const { key, value } of this.base.view.createReadStream({ gt: 'carry/', lt: 'carry0' }))
      out.push({
        key: key.slice('carry/'.length),
        role: value.role,
        name: value.name,
        me: false,
        moving: true,
        person: value.person || key.slice('carry/'.length),
        mark: value.mark || null,
        shared: value.shared || null,
        want: !!value.want,
        seats: value.seats || {},
        wishes: value.wishes || []
      })
    // Устройства одного человека — рядом
    const order = (m) => ROLES.indexOf(m.role)
    return out.sort((a, b) => order(a) - order(b) || a.person.localeCompare(b.person) || a.name.localeCompare(b.name))
  }

  // Принято ли устройство: в виде базы есть его запись device/<журнал>. Признак base.writable для этого
  // не годится: в режиме optimistic он верен уже для записи «вхожу», которую ещё никто не принял
  async accepted() {
    if (!this.base) return false
    await this.base.update()
    return (await this.base.view.get('device/' + hex(this.base.local.key))) !== null
  }

  info() {
    const peers = this.swarm ? this.swarm.connections.size : 0
    // revoked — доступ отозвали; orphan — сундук переехал без ключа для этого устройства. Сундук стёрт, нужно новое приглашение
    if (this.state && (this.state.revoked || this.state.orphan))
      return { waiting: false, title: this.title, revoked: !!this.state.revoked, orphan: !!this.state.orphan, writable: false, role: null, peers, length: 0 }
    if (!this.base)
      return {
        waiting: true,
        title: this.title,
        // Вход заново после отзыва: остальное на этом компьютере уже есть
        again: !!(this.state && this.state.pending && this.state.pending.again),
        name: this.state ? (this.state.pending || {}).name || '' : '',
        recovering: this.asking !== null,
        own: this.wantsLink(),
        rejected: this.rejected,
        writable: false,
        role: null,
        peers,
        length: 0
      }
    return {
      waiting: false,
      title: this.title,
      writable: this.base.writable,
      role: this.role,
      peers,
      length: this.base.length,
      epoch: this.epoch(),
      // Кого отозвали при переходе в эту эпоху: для списка «Что сменить»
      changeAfter: this.revokedNames,
      moving: this.prev !== null && this.carrying,
      admin: this.admin
    }
  }

  // over — какую правку записи видел человек, когда начал менять (edit из list)
  async put({ id = null, title = '', site = '', login, password, note = '', fields = [], tabs = [], back = null, over = null }) {
    await this.needWrite()
    const entryId = id || hex(crypto.randomBytes(8))
    const op = { type: 'entry.put', id: entryId, title, site, login, password, note, fields: cleanFields(fields), tabs: cleanTabs(tabs), at: this.now() }
    if (back) op.back = back
    if (id && over) op.over = over
    await this.base.append(op)
    await this.base.update()
    return entryId
  }

  // Версии записи от новой к старой; первая — нынешняя
  async history(id) {
    if (!this.base) return []
    await this.base.update()
    const entry = await this.base.view.get('entry/' + id)
    if (entry === null) return []
    const out = [entry.value]
    for await (const { value } of this.base.view.createReadStream({ ...historyRange(id), reverse: true })) out.push(value)
    return out.map(({ trashed: _trashed, tabs: _tabs, ...v }) => ({ ...v, note: v.note || '', fields: v.fields || [] }))
  }

  // «Вернуть эту версию»: новая версия с прежними полями. Вкладки остаются нынешние: они не о содержимом
  async putBack(id, version) {
    const [current, ...past] = await this.history(id)
    if (!current) throw new Error('Нет записи')
    const old = past.find((v) => v.version === version)
    if (!old) throw new Error('Такой версии в истории нет')
    const { value } = await this.base.view.get('entry/' + id)
    if (value.trashed) throw new Error('Запись в корзине: сначала верните её оттуда')
    const lost = await this.lost(id)
    const res = await this.put({ ...old, tabs: value.tabs || [], back: version, over: editOf(value) })
    // Историю открыли и версию выбрали: с перекрытыми правками разобрались
    if (lost.length > 0)
      await this.clashDone(
        id,
        lost.map((x) => x.edit)
      )
    return res
  }

  // Правки, которые перекрыла другая, сделанная в то же время: [{ edit, version, who }]
  async lost(id) {
    const clash = await this.base.view.get('clash/' + id)
    return clash === null ? [] : clash.value.lost
  }

  async clashDone(id, edits) {
    await this.needWrite()
    if (typeof id !== 'string' || !Array.isArray(edits)) throw new Error('Нет записи')
    await this.base.append({ type: 'clash.done', id, edits: edits.filter(isEdit).slice(0, 10) })
    await this.base.update()
    return true
  }

  // Много записей сразу (загрузка из файла): пачками, чтобы не раздувать один блок журнала
  // newId — под каким id положить, если он нужен заранее; past — прежние версии записи от старой к новой (перенос со своего другого компьютера)
  async putMany(entries) {
    await this.needWrite()
    const now = this.now()
    let batch = []
    for (const e of entries) {
      const id = e.newId || hex(crypto.randomBytes(8))
      // Запись со всей историей — в одной пачке: обрыв не оставит её с половиной версий
      for (const v of [...(e.past || []), e])
        batch.push({
          type: 'entry.put',
          id,
          title: v.title || '',
          site: v.site || '',
          login: v.login || '',
          password: v.password || '',
          note: v.note || '',
          fields: cleanFields(v.fields),
          tabs: cleanTabs(e.tabs),
          at: v.at || (e.past ? null : now)
        })
      if (batch.length < 50) continue
      await this.base.append(batch)
      batch = []
    }
    if (batch.length > 0) await this.base.append(batch)
    await this.base.update()
    return entries.length
  }

  // Запись пришла из другого сундука, где её пароль видели: в «Что сменить»
  async markChange(id) {
    await this.note({ type: 'entry.tochange', id })
  }

  async needWrite() {
    if (!this.base) throw new Error('Вас ещё не пустили в сундук')
    if (!(await this.accepted())) throw new Error('Устройство ещё не принято в сундук')
    await this.refreshRole()
    if (!can.write(this.role)) throw new Error('У вас только просмотр: менять записи нельзя')
  }

  // В корзину, из корзины, навсегда (навсегда — только админ)
  async mark(type, id) {
    await this.needWrite()
    if (type === 'entry.purge' && !can.admin(this.role)) throw new Error('Навсегда удаляет только админ')
    if (typeof id !== 'string' || !id) throw new Error('Нет записи')
    await this.base.append(type === 'entry.trash' ? { type, id, at: Date.now() } : { type, id })
    await this.base.update()
    return true
  }

  // Избранное: id записей, общих и личных
  async stars() {
    if (!this.base) return []
    const out = []
    for await (const { key } of this.base.view.createReadStream({ gt: 'star/', lt: 'star0' })) out.push(key.slice('star/'.length))
    return out
  }

  async star(ids, on) {
    await this.needWrite()
    for (let i = 0; i < ids.length; i += 200) await this.base.append({ type: 'star', ids: ids.slice(i, i + 200), on: !!on })
    await this.base.update()
    return true
  }

  // Вкладки и среды, как они лежат в базе: [{ id, name, order, env, hidden }]
  async storedTabs() {
    if (!this.base) return []
    const out = []
    for await (const { key, value } of this.base.view.createReadStream({ gt: 'tab/', lt: 'tab0' })) out.push({ id: key.slice('tab/'.length), ...value })
    return out.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
  }

  // Свои вкладки сундука по порядку: [{ id, name, order }]
  async tabs() {
    return (await this.storedTabs()).filter((t) => !t.env)
  }

  // Среды: встроенные (переименованные — с новым именем, убранных нет) и свои
  async envs() {
    if (!this.base) return []
    const stored = (await this.storedTabs()).filter((t) => t.env)
    const untouched = ENVS.filter((e) => !stored.some((t) => t.id === e.id)).map((e) => ({ ...e, env: true }))
    return [...untouched, ...stored.filter((t) => !t.hidden)].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
  }

  // Создать или переименовать вкладку или среду (id нет — новая); меняют админ и помощник
  async putTab({ id = null, name, order = null, env = false }) {
    await this.needWrite()
    if (!can.invite(this.role)) throw new Error((env ? 'Среды' : 'Вкладки') + ' меняют админ и помощник')
    const title = String(name || '').trim()
    if (!title) throw new Error(env ? 'У среды нужно название' : 'У вкладки нужно название')
    const tabs = env ? await this.envs() : await this.tabs()
    const same = (t) => t.name.toLowerCase() === title.toLowerCase()
    if (env && tabs.some((t) => same(t) && t.id !== id)) throw new Error('Такая среда уже есть')
    // Убранную встроенную возвращает новая с тем же названием: метки у записей оживают
    const back = env && !id ? ENVS.find((e) => same(e) && !tabs.some((t) => t.id === e.id)) : null
    const tabId = id || (back ? back.id : hex(crypto.randomBytes(5)))
    const prev = tabs.find((t) => t.id === tabId) || back
    const nextOrder = order !== null ? Number(order) : prev ? prev.order : tabs.reduce((m, t) => Math.max(m, t.order), 0) + 1
    const op = { type: 'tab.put', id: tabId, name: title, order: nextOrder }
    await this.base.append(env ? { ...op, env: true } : op)
    await this.base.update()
    return tabId
  }

  async delTab(id) {
    await this.needWrite()
    if (!can.invite(this.role)) throw new Error('Вкладки и среды меняют админ и помощник')
    await this.base.append({ type: 'tab.del', id })
    await this.base.update()
    return true
  }

  async list() {
    if (!this.base) return []
    await this.base.update()
    const out = []
    const change = new Map()
    const lost = new Map()
    for await (const { key, value } of this.base.view.createReadStream({ gt: 'clash/', lt: 'clash0' })) lost.set(key.slice('clash/'.length), value.lost)
    for await (const { key, value } of this.base.view.createReadStream({ gt: 'tochange/', lt: 'tochange0' }))
      change.set(key.slice('tochange/'.length), value.done ? 'done' : 'todo')
    for await (const { value } of this.base.view.createReadStream({ gt: 'entry/', lt: 'entry0' }))
      out.push({
        ...value,
        note: value.note || '',
        fields: value.fields || [],
        tabs: value.tabs || [],
        trashed: value.trashed || null,
        edit: editOf(value),
        lost: lost.get(value.id) || [],
        change: change.get(value.id) || null
      })
    return out
  }

  async closeAll() {
    clearInterval(this.timer)
    this.timer = null
    for (const pending of this.requests.values()) for (const resolve of pending.waiters) resolve()
    this.requests.clear()
    const { swarm, pairing } = this
    if (swarm)
      await this.watch.close(async () => {
        await pairing.close().catch(() => {})
        await swarm.destroy()
      })
    if (this.wakeup) this.wakeup.destroy()
    if (this.prev) await this.prev.close().catch(() => {})
    for (const { base } of this.olds) await base.close().catch(() => {})
    this.olds = []
    if (this.base) await this.base.close()
    if (this.store) await this.store.close()
    // После close тот же объект можно открыть снова (после «Забыли пин-код» — уже новый сундук)
    this.swarm = this.watch = this.wakeup = this.pairing = this.candidate = this.base = this.prev = this.store = null
    this.role = null
    this.sheetSign = null
    this.asking = null
    this.admin = {}
  }

  async close() {
    await this.closeAll()
    this.state = null
  }
}

module.exports = Vault
module.exports.parseInvite = parseInvite
