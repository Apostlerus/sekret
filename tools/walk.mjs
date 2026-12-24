// Проход двух окон Секретницы без мыши: через отладочный порт WebView2 (CDP).
// Окна запускать с WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=<порт>.
// Сценарий: main создаёт сундук и делает код приглашения, b вводит его с именем и ждёт, main нажимает «Пустить»; main добавляет запись с сайтом и своим полем «Токен»,
// b видит её и через «Изменить» меняет пароль и добавляет открытое поле, main видит версию 2; личная запись main до b не доходит;
// корзина (возврат общей, «навсегда» для личной), main делает b «только просмотр» — у b пропадают правки общих, ядро их не принимает; замок кнопкой и по простою, пин-код и его смена в настройках; глаз у пароля и выбор скина в настройках работают. Окно — React (renderer/), элементы ищем по data-role и name.
// Запуск: sekret.exe --name wa, sekret.exe --name wb, затем node tools/walk.mjs 9301
import { readFileSync } from 'node:fs'
const ports = process.argv.slice(2).map(Number)
if (ports.length === 0) ports.push(9301)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const t0 = Date.now()
const say = (s) => console.log(String(Date.now() - t0).padStart(6), s)

class Page {
  constructor(url) {
    this.ws = new WebSocket(url)
    this.next = 1
    this.waiting = new Map()
    this.onDialog = null
    this.ws.onmessage = (m) => {
      const msg = JSON.parse(m.data)
      if (msg.id && this.waiting.has(msg.id)) {
        this.waiting.get(msg.id)(msg)
        this.waiting.delete(msg.id)
      } else if (msg.method === 'Page.javascriptDialogOpening' && this.onDialog) {
        this.onDialog(msg.params)
      }
    }
  }
  open() {
    return new Promise((resolve, reject) => {
      this.ws.onopen = resolve
      this.ws.onerror = reject
    })
  }
  send(method, params = {}) {
    const id = this.next++
    this.ws.send(JSON.stringify({ id, method, params }))
    return new Promise((resolve) => this.waiting.set(id, resolve))
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400))
    return r.result?.result?.value
  }
  async until(what, expr, ms = 60000) {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (await this.eval(expr)) return
      await sleep(100)
    }
    throw new Error('не дождались: ' + what)
  }
}

// Страницы со всех портов; окна различаем по заголовку окна Tauri
const pages = {}
for (const port of ports) {
  let list
  try {
    list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  } catch {
    continue
  }
  for (const t of list.filter((t) => t.type === 'page')) {
    const p = new Page(t.webSocketDebuggerUrl)
    await p.open()
    const title = await p.eval('window.__TAURI__.window.getCurrentWindow().title()')
    // Окна для прохода — sekret.exe --name wa и --name wb: своя папка данных, чужие сундуки не задеваем
    pages[title.endsWith('— wb') ? 'b' : 'main'] = p
  }
}
if (!pages.main || !pages.b) throw new Error('нашлись окна: ' + Object.keys(pages).join(', '))
const { main, b } = pages
say('оба окна найдены')

const has = (sel) => `!!document.querySelector(${JSON.stringify(sel)})`
const text = (sel) => `(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '')`
// Значение в поле — как при вводе с клавиатуры. React следит за полем через свой обработчик,
// поэтому значение ставим штатным сеттером элемента и шлём input (для выбора — change)
const fill = (sel, v) =>
  `(() => { const el = document.querySelector(${JSON.stringify(sel)}); const proto = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(v)}); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); return true })()`
const click = (sel) => `(document.querySelector(${JSON.stringify(sel)}).click(), true)`
const LIST = '[data-role=list]'
const ADD = 'form[data-role=add]'
const flat = (s) => s.replace(/\s+/g, ' ').trim()

await main.until('первый вопрос в main', has('[data-role=way-create]'))
await b.until('первый вопрос в b', has('[data-role=way-invite]'))
await main.eval(click('[data-role=way-create]'))
await main.until('новый сундук в main', has('[data-role=create]'), 3000)
await b.eval(click('[data-role=way-invite]'))
await b.until('вход по приглашению в b', has('[data-role=join]'), 3000)

// Пин-код у каждого устройства свой
const PIN_A = '271828'
const PIN_B = '3141'
await main.eval(fill('[name=name]', 'Владимир, ПК'))
await main.eval(fill('[name=pin]', PIN_A))
await main.eval(fill('[name=pin2]', PIN_A))
await main.eval(click('[data-role=create]'))
await main.until('main открыл сундук', has(LIST))
say('main: сундук создан, статус «' + (await main.eval(text('[data-role=status]'))) + '»')

// «Пригласить» → роль «участник» → «Создать код»
await main.eval(click('[data-role=invite]'))
await main.until('диалог приглашения', has('[data-role=invite-create]'), 3000)
await main.eval(click('[data-role=invite-create]'))
await main.until('код приглашения', has('[name=inviteCode]'), 5000)
const invite = await main.eval(`document.querySelector('[name=inviteCode]').value`)
await main.eval(`(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)`)
say('код приглашения: ' + invite.length + ' знаков')

await b.eval(fill('[name=name]', 'Мария, ноутбук'))
await b.eval(fill('input[name=invite]', invite))
await b.eval(fill('[name=pin]', PIN_B))
await b.eval(fill('[name=pin2]', PIN_B))
const asked = Date.now()
await b.eval(click('[data-role=join]'))
await b.until('b ждёт', has('[data-role=wait-page]'), 10000)
// Ключа сундука у b до «Пустить» нет: ядро не отдаёт записей
const early = await b.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.length)")
if (early !== 0) throw new Error('b видит записи до «Пустить»: ' + early)
await main.until('заявка в main', has('[data-role=requests] [data-role=admit]'), 90000)
say(`заявка дошла до main через ${Date.now() - asked} мс: «${flat(await main.eval(text('[data-role=requests]')))}»`)
const admitted = Date.now()
await main.eval(click('[data-role=requests] [data-role=admit]'))
await b.until('b вошёл', has(LIST), 60000)
await b.until('b принят', `${text('[data-role=status]')}.includes('участник')`)
say(`b пустили, сундук открылся через ${Date.now() - admitted} мс, статус «${await b.eval(text('[data-role=status]'))}»`)

// Форма новой записи — в окошке: «Добавить», а комментарий, свои поля и метки — под «Ещё»
const openAdd = async (p, more = false) => {
  await p.eval(click('[data-role=add-show]'))
  await p.until('форма записи', has(ADD), 5000)
  if (!more) return
  await p.eval(click('[data-role=add-more]'))
  await p.until('форма целиком', has(`${ADD} [name=note]`), 5000)
}
// Карточка записи: правка, история, избранное, перенос, корзина
const row = (site) => `[...document.querySelectorAll('[data-entry]')].find((r) => r.innerText.includes('${site}'))`
const openCard = async (p, site) => {
  await p.eval(`(${row(site)}.querySelector('[data-role=entry-open]').click(), true)`)
  await p.until('карточка ' + site, has('[data-role=entry-card]'), 5000)
}
// Закрыть все окошки сверху вниз
const closeAll = async (p) => {
  for (let i = 0; i < 6 && (await p.eval(has('dialog[open]'))); i++) {
    await p.eval(`([...document.querySelectorAll('dialog[open]')].at(-1).dispatchEvent(new Event('cancel', { cancelable: true })), true)`)
    await sleep(150)
  }
  if (await p.eval(has('dialog[open]'))) throw new Error('окошко не закрылось')
}
const mark = (v) => fill('[name=mark]', v)

await openAdd(main, true)
// Глаз в форме: пароль точками, по щелчку виден, по второму снова точками
const pwType = () => main.eval(`document.querySelector('${ADD} [name=password]').type`)
const eye1 = await pwType()
await main.eval(click(`${ADD} [data-role=eye]`))
const eye2 = await pwType()
await main.eval(click(`${ADD} [data-role=eye]`))
const eye3 = await pwType()
if (eye1 !== 'password' || eye2 !== 'text' || eye3 !== 'password') throw new Error(`глаз: ${eye1} → ${eye2} → ${eye3}`)
say(`глаз в форме: ${eye1} → ${eye2} → ${eye3}`)

await main.eval(fill(`${ADD} [name=site]`, 'mail.example.com'))
await main.eval(fill(`${ADD} [name=login]`, 'buh@example.com'))
await main.eval(fill(`${ADD} [name=password]`, 'odin-dva-tri'))
await main.eval(fill(`${ADD} [name=note]`, 'Почта бухгалтерии'))
// Своё поле: «+ поле», название и скрытое значение
await main.eval(click(`${ADD} [data-role=add-field]`))
await main.until('строка своего поля', has(`${ADD} [data-field="0"]`))
await main.eval(fill(`${ADD} [data-field="0"] [name=fieldName]`, 'Токен'))
await main.eval(fill(`${ADD} [data-field="0"] [name=fieldValue]`, 'tok-123'))
const added = Date.now()
await main.eval(`(document.querySelector('${ADD}').requestSubmit(), true)`)
await main.until('запись в main', `${text(LIST)}.includes('Почта бухгалтерии')`)
await b.until('запись дошла до b', `${text(LIST)}.includes('mail.example.com')`)
say(`b увидел запись через ${Date.now() - added} мс: «${flat(await b.eval(text('[data-entry]')))}»`)
await openCard(b, 'mail.example.com')
await b.until('своё поле у b', `${text('[data-role=entry-card] [data-role=field-list]')}.includes('Токен')`)
if (await b.eval(`${text('[data-role=entry-card] [data-role=field-list]')}.includes('tok-123')`)) throw new Error('токен виден без глаза')
say('у b своё поле «Токен», значение под точками')
// Сайт — ссылка, комментарий под ним. Браузер не открываем: Rust должен отказать всему, кроме http и https
const siteText = await b.eval(text('[data-entry] [data-role=site]'))
const noteText = await b.eval(text('[data-entry] [data-role=note]'))
if (siteText !== 'mail.example.com' || noteText !== 'Почта бухгалтерии') throw new Error(`сайт «${siteText}», комментарий «${noteText}»`)
const refused = []
for (const url of ['javascript:alert(1)', 'file:///C:/Windows/notepad.exe', 'https://a b'])
  refused.push(await b.eval(`window.__TAURI__.core.invoke('open_site', { url: ${JSON.stringify(url)} }).then(() => 'открыл', (e) => 'отказ')`))
if (refused.some((r) => r !== 'отказ')) throw new Error('open_site открыл не сайт: ' + refused.join(', '))
say('у b сайт ссылкой «' + siteText + '», комментарий «' + noteText + '»; javascript:, file: и адрес с пробелом не открываются')

// «Изменить» в b: новый пароль и второе своё поле
const edited = Date.now()
await b.eval(click('dialog[open] [data-role=change]'))
await b.until('диалог правки', has('dialog[open] input[name=password]'))
await b.eval(fill('dialog[open] input[name=password]', 'novyi-parol'))
await b.eval(click('dialog[open] [data-role=add-field]'))
await b.until('второе поле в диалоге', has('dialog[open] [data-field="1"]'))
await b.eval(fill('dialog[open] [data-field="1"] [name=fieldName]', 'Тариф'))
await b.eval(click('dialog[open] [data-field="1"] [data-role=secret]'))
await b.eval(fill('dialog[open] [data-field="1"] [name=fieldValue]', 'basic'))
await b.eval(click('dialog[open] [data-role=save]'))
await b.until('правка сохранена', `!${has('dialog[open] [data-role=save]')} && ${text('[data-role=history]')}.includes('версия 2')`)
await closeAll(b)
await main.until('правка b дошла до main', `window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l[0].version === 2)`)
say(`main увидел версию 2 через ${Date.now() - edited} мс: «${flat(await main.eval(text('[data-entry]')))}»`)

const list = await main.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' })")
const e = list[0]
const want = [
  { name: 'Токен', value: 'tok-123', secret: true },
  { name: 'Тариф', value: 'basic', secret: false }
]
if (
  e.password !== 'novyi-parol' ||
  e.site !== 'mail.example.com' ||
  e.version !== 2 ||
  JSON.stringify(e.fields.map(({ name, value, secret }) => ({ name, value, secret }))) !== JSON.stringify(want)
)
  throw new Error('не та запись: ' + JSON.stringify(e))
say('в main пароль новый, сайт на месте, поля «Токен» (скрытое) и «Тариф» (открытое), версия 2')

// История: щелчок по «версия 2» — обе версии, кто и что поменял; «Вернуть эту версию» даёт версию 3 с прежним паролем, b видит её
const HIST = '[data-role=history-list]'
const readShared = (p) =>
  p.eval(
    "window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => { const e = l.find((x) => x.scope === 'shared'); return e.version + ' ' + e.password })"
  )
const before = await main.eval(
  "window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => window.__TAURI__.core.invoke('core_call', { method: 'history', params: l.find((x) => x.scope === 'shared') })).then((h) => h[1].password)"
)
await openCard(main, 'mail.example.com')
await main.until('версия 2 в карточке', `${text('[data-role=history]')}.includes('версия 2')`, 5000)
await main.eval(`([...document.querySelectorAll('[data-role=history]')].find((x) => x.textContent.includes('версия 2')).click(), true)`)
await main.until('история', has(`${HIST} [data-version="1"]`), 5000)
const history = flat(await main.eval(text(HIST)))
if (!history.includes('Мария') || !history.includes('пароль')) throw new Error('в истории нет автора или что поменялось: ' + history)
await main.eval(click(`${HIST} [data-version="1"] [data-role=history-back]`))
await main.until('версия 3', has(`${HIST} [data-version="3"]`), 10000)
await closeAll(main)
await b.until('b видит возврат', `window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.some((e) => e.version === 3))`, 20000)
if ((await readShared(b)) !== '3 ' + before) throw new Error('вернулся не тот пароль')
say(`история: «${history}»; вернули версию 1, у b она стала версией 3`)

// Код 2FA: снимок QR-кода (ключ-образец JBSWY3DPEHPK3PXP) вставляем в форму, в обоих окнах один и тот же код
const qr = readFileSync(new URL('./qr-2fa.png', import.meta.url)).toString('base64')
await openCard(main, 'mail.example.com')
await main.eval(click('dialog[open] [data-role=change]'))
await main.until('диалог правки', has('dialog[open] [data-role=add-totp]'))
await main.eval(click('dialog[open] [data-role=add-totp]'))
await main.until('поле кода', has('dialog[open] [name=totp]'))
await main.eval(`(() => {
  const data = new DataTransfer()
  data.items.add(new File([Uint8Array.from(atob('${qr}'), (c) => c.charCodeAt(0))], 'qr.png', { type: 'image/png' }))
  document.querySelector('dialog[open] [name=totp]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  return true
})()`)
await main.until('код из QR', `(${text('dialog[open] [data-role=totp-now]')} || '').includes('Код сейчас')`, 10000)
await main.eval(click('dialog[open] [data-role=save]'))
await main.until('правка сохранена', `!${has('dialog[open] [data-role=save]')}`)
await closeAll(main)
await b.until('код у b', has('[data-entry] [data-role=totp-copy]'), 20000)
let codes = []
for (let i = 0; i < 20 && (codes.length === 0 || codes[0] !== codes[1]); i++) {
  await sleep(200)
  codes = await Promise.all([main, b].map((p) => p.eval(text('[data-entry] [data-role=totp-copy]'))))
}
if (codes[0] !== codes[1] || !/^\d{3} \d{3}$/.test(codes[0])) throw new Error('коды 2FA разные: ' + codes)
say(`код 2FA из QR-кода: в main «${codes[0]}», у b «${codes[1]}»`)

// Избранное: звёздочка в main, у b её нет
const stars = (p) => p.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.filter((e) => e.star).length)")
await openCard(main, 'mail.example.com')
await main.eval(click('dialog[open] [data-role=star]'))
await main.until('звёздочка', has('[data-role=star][aria-pressed=true]'), 5000)
await sleep(2000)
const starred = [await stars(main), await stars(b)]
if (starred.join() !== '1,0') throw new Error('избранное: ' + starred)
await main.eval(click('dialog[open] [data-role=star]'))
await main.until('звёздочка снята', `!${has('[data-role=star][aria-pressed=true]')}`, 5000)
await closeAll(main)
say('избранное: в main одна запись, у b ни одной')

// Личное: запись со вкладки «Личное» в main не должна дойти до b
await main.eval(click('[role=tablist] [data-tab=personal]'))
await openAdd(main, true)
await main.until('форма стала личной', `document.querySelector('${ADD} [name=scope]').value === 'personal'`)
await main.eval(fill(`${ADD} [name=site]`, 'bank.example.com'))
await main.eval(fill(`${ADD} [name=note]`, 'Мой банк'))
await main.eval(fill(`${ADD} [name=login]`, 'vladimir'))
await main.eval(fill(`${ADD} [name=password]`, 'lichnyi'))
await main.eval(`(document.querySelector('${ADD}').requestSubmit(), true)`)
await main.until('личная запись в main', `${text(LIST)}.includes('Мой банк')`)
say('main, вкладка «Личное»: «' + flat(await main.eval(text(LIST))) + '»')
await main.eval(click('[role=tablist] [data-tab=shared]'))
await main.until('вкладка «Общее»', `!${text(LIST)}.includes('Мой банк')`, 3000)
// b успел бы получить запись за это время: общая запись доходила за ~5 с
await sleep(8000)
const bList = await b.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' })")
if (bList.some((e) => e.note === 'Мой банк')) throw new Error('личная запись дошла до b')
say('через 8 с у b записей: ' + bList.length + ', личной записи main среди них нет')
const tabs = (p) => p.eval("[...document.querySelectorAll('[role=tablist] button')].map((b) => b.innerText.replace(/\\s+/g, ' ')).join(' | ')")
say('вкладки main: ' + (await tabs(main)) + '; b: ' + (await tabs(b)))

// Корзина: main удаляет общую запись — у b она в «Корзине»; b возвращает — у main она снова в списке
await main.eval(click('[role=tablist] [data-tab=all]'))
await main.until('общая запись в «Все»', `!!${row('mail.example.com')}`, 3000)
const trashed = Date.now()
await openCard(main, 'mail.example.com')
await main.eval(click('dialog[open] [data-role=trash]'))
await main.until('вопрос об удалении', has('[data-role=trash-confirm]'), 3000)
await main.eval(click('[data-role=trash-confirm]'))
await main.until('запись ушла из списка main', `!${row('mail.example.com')}`, 5000)
await b.eval(click('[data-role=trash-show]'))
await b.until('запись в корзине b', `!!${row('mail.example.com')}`)
say(`b увидел запись в корзине через ${Date.now() - trashed} мс: «${flat(await b.eval(`${row('mail.example.com')}.innerText`))}»`)
if (await b.eval(`!!${row('mail.example.com')}.querySelector('[data-role=purge]')`)) throw new Error('у общей записи в корзине есть «навсегда»')
const purgeShared = await b.eval(
  "window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => window.__TAURI__.core.invoke('core_call', { method: 'purge', params: { id: l[0].id, scope: 'shared' } })).then(() => 'удалило', (e) => String(e))"
)
if (!purgeShared.includes('админ')) throw new Error('ядро удалило общую запись навсегда: ' + purgeShared)
const restored = Date.now()
await b.eval(`(${row('mail.example.com')}.querySelector('[data-role=restore]').click(), true)`)
await main.until('запись вернулась в main', `!!${row('mail.example.com')}`)
say(`b вернул запись, main увидел через ${Date.now() - restored} мс; «навсегда» для общей ядро не делает: «${purgeShared}»`)
await b.eval(click('[role=tablist] [data-tab=all]'))
// Личная: в корзину и навсегда
await openCard(main, 'bank.example.com')
await main.eval(click('dialog[open] [data-role=trash]'))
await main.until('вопрос об удалении', has('[data-role=trash-confirm]'), 3000)
await main.eval(click('[data-role=trash-confirm]'))
await main.eval(click('[data-role=trash-show]'))
await main.until('личная в корзине', `!!${row('bank.example.com')}`, 5000)
await main.eval(`(${row('bank.example.com')}.querySelector('[data-role=purge]').click(), true)`)
await main.until('вопрос «навсегда»', has('[data-role=purge-confirm]'), 3000)
await main.eval(click('[data-role=purge-confirm]'))
await main.until('личная удалена навсегда', `!${row('bank.example.com')}`, 5000)
const mainList = await main.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' })")
if (mainList.some((e) => e.site === 'bank.example.com')) throw new Error('личная запись осталась в ядре')
say('личная запись: в корзину и навсегда, в ядре её больше нет; вкладки main: ' + (await tabs(main)))
await main.eval(click('[role=tablist] [data-tab=all]'))

// Роль: main делает b «только просмотр» в «Участниках»
await main.eval(click('[data-role=members]'))
await main.until('список участников', has('[data-member] select'), 5000)
say('участники в main: ' + flat(await main.eval(text('[data-role=member-list]'))))
await main.eval(
  `(() => { const s = document.querySelector('[data-member] select'); s.value = 'viewer'; s.dispatchEvent(new Event('change', { bubbles: true })); return true })()`
)
await main.until('роль сменилась', `${text('[data-role=member-list]')}.includes('только просмотр')`, 5000)
await main.eval(`(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)`)
await b.until('b стал «только просмотр»', `${text('[data-role=status]')}.includes('только просмотр')`, 30000)
await openCard(b, 'mail.example.com')
await b.until('у b пропали правки', `!${has('dialog[open] [data-role=change]')} && !${has('dialog[open] [data-role=trash]')}`, 5000)
await closeAll(b)
await openAdd(b)
const scopes = await b.eval(`[...document.querySelectorAll('${ADD} [name=scope] option')].map((o) => o.value).join(',')`)
await closeAll(b)
const viewerPut = await b.eval(
  "window.__TAURI__.core.invoke('core_call', { method: 'put', params: { scope: 'shared', site: 'x.example', login: '', password: '', note: '', fields: [] } }).then(() => 'записало', (e) => String(e))"
)
if (scopes !== 'personal' || !viewerPut.includes('просмотр')) throw new Error(`b после «только просмотр»: форма ${scopes}, ядро «${viewerPut}»`)
say(`b — только просмотр: правок у общих нет, форма только для личного, ядро: «${viewerPut}»`)

// Замок: кнопка в шапке; под замком ядро записей не отдаёт; неверный пин-код — ошибка, верный — список
await b.eval(click('[data-role=lock]'))
await b.until('замок в b', has('[data-role=lock-page]'), 5000)
const lockedList = await b.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' }).then(() => 'отдало', (e) => String(e))")
if (!String(lockedList).includes('заблокирована')) throw new Error('под замком ядро ответило: ' + lockedList)
await b.eval(fill('[data-role=unlock-form] [name=pin]', '000000'))
await b.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
await b.until('ошибка неверного пин-кода', `${text('[data-role=pin-error]')}.includes('Неверный')`, 5000)
say('замок: ядро не отдаёт записи («' + lockedList + '»), неверный пин-код: «' + (await b.eval(text('[data-role=pin-error]'))) + '»')
await b.eval(fill('[data-role=unlock-form] [name=pin]', PIN_B))
await b.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
await b.until('b открыт пин-кодом', has(LIST), 10000)
await b.until('записи после замка', `${text(LIST)}.includes('Почта бухгалтерии')`, 10000)
say('верный пин-код открыл b, записи на месте')

// Простой: блокировка через 6 с (в настройках минимум минута — здесь короче, через то же хранилище)
await b.eval(`(localStorage.setItem('sekret.lockAfter', '0.1'), true)`)
const idleFrom = Date.now()
await b.until('замок по простою', has('[data-role=lock-page]'), 20000)
say(`простой: замок через ${((Date.now() - idleFrom) / 1000).toFixed(1)} с`)
await b.eval(`(localStorage.setItem('sekret.lockAfter', '1'), true)`)
// Без «Открыть»: длина известна, пин-код проверяется после последнего знака
await b.eval(fill('[data-role=unlock-form] [name=pin]', PIN_B))
await b.until('b открыт после простоя', has(LIST), 10000)

// Смена пин-кода в «Настройках»: неверный нынешний — ошибка; верный — сменён, после замка открывает только новый
const PIN_B2 = '2718'
await b.eval(click('[data-role=settings]'))
await b.until('настройки', has('dialog[open] [data-tab=safety]'), 5000)
await b.eval(click('dialog[open] [data-tab=safety]'))
await b.until('настройки с пин-кодом', has('dialog[open] [data-role=change-pin]'), 5000)
const changeForm = 'dialog[open] [data-role=change-pin]'
await b.eval(fill(`${changeForm} [name=oldPin]`, '9999'))
await b.eval(fill(`${changeForm} [name=pin]`, PIN_B2))
await b.eval(fill(`${changeForm} [name=pin2]`, PIN_B2))
await b.eval(`(document.querySelector('${changeForm}').requestSubmit(), true)`)
await b.until('ошибка старого пин-кода', has('[data-role=change-pin-error]'), 15000)
const wrongOld = flat(await b.eval(text('[data-role=change-pin-error]')))
await b.eval(fill(`${changeForm} [name=oldPin]`, PIN_B))
await b.eval(fill(`${changeForm} [name=pin]`, PIN_B2))
await b.eval(fill(`${changeForm} [name=pin2]`, PIN_B2))
const changedAt = Date.now()
await b.eval(`(document.querySelector('${changeForm}').requestSubmit(), true)`)
await b.until(
  'пин-код сменён',
  `!document.querySelector('[data-role=change-pin-error]') && document.querySelector('${changeForm} [name=oldPin]').value === ''`,
  30000
)
const changeMs = Date.now() - changedAt
await b.eval("(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)")
await b.until('записи после смены', `${text(LIST)}.includes('Почта бухгалтерии')`, 10000)
await b.eval(click('[data-role=lock]'))
await b.until('замок после смены', has('[data-role=lock-page]'), 5000)
await b.eval(fill('[data-role=unlock-form] [name=pin]', PIN_B))
await b.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
await b.until('старый не подходит', `${text('[data-role=pin-error]')}.includes('Неверный')`, 5000)
await b.eval(fill('[data-role=unlock-form] [name=pin]', PIN_B2))
await b.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
await b.until('новый открыл b', has(LIST), 10000)
await b.until('записи с новым пин-кодом', `${text(LIST)}.includes('Почта бухгалтерии')`, 10000)
say(`смена пин-кода: неверный нынешний — «${wrongOld}»; смена за ${changeMs} мс; старый после замка не подходит, новый открыл, записи на месте`)

// Скин: шестерёнка в шапке открывает «Настройки», щелчок по образцу меняет окно и запоминается
const skinBefore = await b.eval('document.documentElement.dataset.skin')
await b.eval(click('[data-role=settings]'))
await b.until('настройки со скинами', has('dialog[open] [data-role=skin-picker] [data-skin=cyberpunk]'))
await b.eval(click('dialog[open] [data-skin=cyberpunk]'))
const skinAfter = await b.eval(
  "[document.documentElement.dataset.skin, localStorage.getItem('sekret.skin'), getComputedStyle(document.body).backgroundColor].join(' ')"
)
await b.eval("(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)")
if (!skinAfter.startsWith('cyberpunk cyberpunk')) throw new Error('скин не сменился: ' + skinAfter)
say(`скин b: ${skinBefore} → ${skinAfter}`)

// Метки: main заводит в сундуке метку «Сервера» и ставит её на запись вместе с «Продом»; у b она появляется с этой записью
if (await main.eval(has('[data-role=lock-page]'))) {
  await main.eval(fill('[data-role=unlock-form] [name=pin]', PIN_A))
  await main.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
  await main.until('main открыт', has(LIST), 10000)
}
await main.eval(click('[data-role=manage-labels]'))
await main.until('окно меток', has('dialog[open] [data-labels-scope=shared] [data-label-row=envtest]'), 5000)
await main.eval(fill('dialog[open] [data-labels-scope=shared] [name=newLabel]', 'Сервера'))
await main.eval(`([...document.querySelectorAll('dialog[open] [data-labels-scope=shared] form')].at(-1).requestSubmit(), true)`)
await main.until('метка создана', `window.__TAURI__.core.invoke('core_call', { method: 'labels' }).then((l) => l.some((t) => t.name === 'Сервера'))`, 10000)
await closeAll(main)
await openAdd(main, true)
await main.until('метка в форме', `${text('[data-role=label-chips]')}.toLowerCase().includes('сервера')`, 5000)
await main.eval(`([...document.querySelectorAll('[data-role=label-chips] button')].find((t) => t.innerText.toLowerCase().includes('сервера')).click(), true)`)
await main.eval(fill(`${ADD} [name=site]`, 'srv.example.com'))
await main.eval(fill(`${ADD} [name=login]`, 'root'))
await main.eval(fill(`${ADD} [name=password]`, 'srv-pass'))
await main.eval(click('[data-role=label-chips] [data-chip=envprod]'))
const tabAt = Date.now()
await main.eval(`(document.querySelector('${ADD}').requestSubmit(), true)`)
await main.until('запись с меткой', `${text(LIST)}.includes('srv.example.com')`, 10000)
await b.until('у b метка «Сервера» с записью', `[...document.querySelectorAll('[name=mark] option')].some((o) => o.text.includes('Сервера'))`, 30000)
const bTabMs = Date.now() - tabAt
await b.eval(mark(await b.eval(`[...document.querySelectorAll('[name=mark] option')].find((o) => o.text.includes('Сервера')).value`)))
await b.until('у b одна запись с меткой', `document.querySelectorAll('[data-entry]').length === 1`, 5000)
const bTabList = flat(await b.eval(text(LIST)))
await b.eval(mark(''))
await b.eval(click('[role=tablist] [data-tab=all]'))
await main.eval(click('[role=tablist] [data-tab=all]'))
if (!bTabList.includes('srv.example.com') || bTabList.includes('mail.example.com')) throw new Error('записи с меткой у b: ' + bTabList)
say(`метка: main создал «Сервера» и поставил на запись, b увидел через ${bTabMs} мс; по метке у b только она`)

// На записи две метки: «Прод» и «Сервера» видны в строке у b, список сужается и до «Прода»
const envRow = `[...document.querySelectorAll('[data-entry]')].some((x) => x.innerText.includes('srv.example.com') && x.innerText.toLowerCase().includes('прод') && x.innerText.toLowerCase().includes('сервера'))`
await b.until('у b обе метки', envRow, 10000)
await b.eval(mark('прод'))
await b.until('у b только прод', `document.querySelectorAll('[data-entry]').length === 1 && ${envRow}`, 5000)
await b.eval(mark(''))
say('метки: у b на записи обе, по «Проду» она одна')

// Отзыв: main отзывает b в «Участниках» — у b общий сундук стёрт и плашка «отозван», личное на месте;
// main переехал в новую базу, общие записи в «Что сменить».
// Простой в b ставился через общее хранилище окон — main мог закрыться тоже
if (await main.eval(has('[data-role=lock-page]'))) {
  await main.eval(fill('[data-role=unlock-form] [name=pin]', PIN_A))
  await main.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
  await main.until('main открыт', has(LIST), 10000)
}
await main.eval(click('[data-role=members]'))
await main.until('кнопка отзыва', has('[data-member] [data-role=revoke]'), 5000)
await main.eval(click('[data-member] [data-role=revoke]'))
await main.until('предупреждение', has('[data-role=revoke-warning]'), 5000)
const warning = flat(await main.eval(text('[data-role=revoke-warning]')))
const revokedAt = Date.now()
await main.eval(click('[data-role=revoke-confirm]'))
await main.until('b ушёл из участников', `!document.querySelector('[data-member] [data-role=revoke]')`, 30000)
await main.eval(`(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)`)
await b.until('у b плашка «отозван» (или замок по простою)', `${has('[data-role=revoked]')} || ${has('[data-role=lock-page]')}`, 60000)
if (await b.eval(has('[data-role=lock-page]'))) {
  await b.eval(fill('[data-role=unlock-form] [name=pin]', PIN_B2))
  await b.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
  await b.until('у b плашка «отозван»', has('[data-role=revoked]'), 30000)
}
const revokedMs = Date.now() - revokedAt
await b.until('у b нет общих записей', `!${text(LIST)}.includes('Почта бухгалтерии')`, 10000)
const bShared = await b.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.filter((e) => e.scope === 'shared').length)")
await main.until('вкладка «Что сменить»', has('[role=tablist] [data-tab=change]'), 10000)
await main.eval(click('[role=tablist] [data-tab=change]'))
const summary = flat(await main.eval(text('[data-role=change-summary]')))
const mainInfo = await main.eval("window.__TAURI__.core.invoke('core_call', { method: 'info' }).then((i) => i.epoch + ' ' + i.role)")
await main.eval(click('[role=tablist] [data-tab=all]'))
if (bShared !== 0 || !mainInfo.startsWith('1 admin')) throw new Error(`после отзыва: у b общих ${bShared}, main ${mainInfo}`)
say(`отзыв: «${warning}»; b увидел отзыв через ${revokedMs} мс, общих записей у b 0; main — эпоха ${mainInfo}; «${summary}»`)

// Несколько сундуков: main создаёт «Прод», кладёт запись, зовёт b «только просмотр»; b входит кнопкой «+», хотя из первого
// сундука его отозвали. Потом main переносит запись из первого сундука в «Прод»: b её видит, у main она в «Что сменить»
const core = (p, method, params = {}) => p.eval(`window.__TAURI__.core.invoke('core_call', ${JSON.stringify({ method, params })})`)
await main.eval(click('[data-role=manage-vaults]'))
await main.until('окно сундуков', has('dialog[open] [data-role=vault-create-show]'), 5000)
await main.eval(click('dialog[open] [data-role=vault-create-show]'))
await main.until('форма сундука', has('dialog[open] [name=vaultTitle]'), 5000)
await main.eval(fill('dialog[open] [name=vaultTitle]', 'Прод'))
await main.eval(click('dialog[open] [data-role=vault-create]'))
const tabOf = (title) => `[...document.querySelectorAll('[role=tablist] [role=tab]')].find((t) => t.innerText.toLowerCase().startsWith('${title}'))`
await main.until('вкладка «Прод»', `!!${tabOf('прод')}`, 20000)
await main.eval(`(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)`)
await main.eval(`(${tabOf('прод')}.click(), true)`)
const prod = await main.eval(`${tabOf('прод')}.dataset.tab`)
await openAdd(main)
await main.until('форма смотрит в «Прод»', `document.querySelector('${ADD} [name=scope]').value === '${prod}'`, 5000)
await main.eval(fill(`${ADD} [name=site]`, 'db.prod.example'))
await main.eval(fill(`${ADD} [name=password]`, 'prod-secret'))
await main.eval(`(document.querySelector('${ADD}').requestSubmit(), true)`)
await main.until('запись в «Проде»', `${text(LIST)}.includes('db.prod.example')`, 10000)
// Меню по правой кнопке на вкладке: окно сразу о её сундуке, без выбора
const tabMenu = async (page, scope, what) => {
  await page.eval(`(document.querySelector('[role=tablist] [data-tab="${scope}"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 })), true)`)
  await page.until('меню на вкладке', has('dialog[data-menu] [data-role=menu-members]'), 3000)
  const items = await page.eval(`[...document.querySelectorAll('dialog[data-menu] button')].map((el) => el.dataset.role.replace('menu-', '')).join(' ')`)
  if (what) await page.eval(click(`[data-role=menu-${what}]`))
  else await page.eval(`(document.querySelector('dialog[data-menu]').dispatchEvent(new Event('cancel', { cancelable: true })), true)`)
  return items
}
await tabMenu(main, prod, 'invite')
await main.until('приглашение в «Прод»', `${text('dialog[open] h2')}.includes('Прод') && !${has('dialog[open] [name=vault]')}`, 5000)
await main.eval(fill('dialog[open] [name=inviteRole]', 'viewer'))
await main.eval(click('[data-role=invite-create]'))
await main.until('код', has('[name=inviteCode]'), 5000)
const prodInvite = await main.eval(`document.querySelector('[name=inviteCode]').value`)
await main.eval(`(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)`)
await b.eval(click('[data-role=manage-vaults]'))
await b.until('окно сундуков у b', has('dialog[open] [data-role=vault-join-show]'), 5000)
await b.eval(click('dialog[open] [data-role=vault-join-show]'))
await b.until('форма входа', has('dialog[open] [name=vaultInvite]'), 5000)
await b.eval(fill('dialog[open] [name=vaultInvite]', prodInvite))
await b.eval(click('dialog[open] [data-role=vault-join]'))
await b.until('b ждёт, окно работает', `${has('[data-role=vault-notice]')} && ${has(LIST)}`, 20000)
await b.eval(`(document.querySelector('dialog[open]')?.dispatchEvent(new Event('cancel')), true)`)
await main.until('заявка в «Прод»', has('[data-role=requests] [data-role=admit]'), 90000)
const prodAsk = flat(await main.eval(text('[data-role=requests]')))
if (!prodAsk.includes('«Прод»')) throw new Error('в заявке не тот сундук: ' + prodAsk)
await main.eval(click('[data-role=requests] [data-role=admit]'))
await b.until('у b вкладка «Прод» с замком', `!!${tabOf('прод')}?.querySelector('svg')`, 60000)
await b.eval(`(${tabOf('прод')}.click(), true)`)
await b.until('запись «Прода» у b', `${text(LIST)}.includes('db.prod.example')`, 60000)
say(`второй сундук: «${prodAsk}»; вкладки b: ${await tabs(b)}`)

// Меню на вкладке: у читателя только «Участники»; новое имя сундука доходит до b. Номер вкладки у каждого компьютера свой
const viewerMenu = await tabMenu(b, await b.eval(`${tabOf('прод')}.dataset.tab`))
if (viewerMenu !== 'members') throw new Error('меню вкладки у читателя: ' + viewerMenu)
for (const title of ['Боевой', 'Прод']) {
  await tabMenu(main, prod, 'rename')
  await main.until('поле имени', has('[name=vaultRename]'), 3000)
  await main.eval(fill('[name=vaultRename]', title))
  await main.until('кнопка открыта', `!document.querySelector('[data-role=vault-rename-confirm]').disabled`, 3000)
  await main.eval(click('[data-role=vault-rename-confirm]'))
  await b.until(`у b вкладка «${title}»`, `!!${tabOf(title.toLowerCase())}`, 30000)
}
say('меню на вкладке: у читателя «Участники», новое имя сундука у b')
await main.eval(click('[role=tablist] [data-tab=shared]'))
await main.until('запись первого сундука', `!!${row('mail.example.com')}`, 5000)
await openCard(main, 'mail.example.com')
await main.eval(click('dialog[open] [data-role=move]'))
await main.until('окно переноса', has('dialog[open] [name=moveTo]'), 5000)
await main.eval(fill('dialog[open] [name=moveTo]', prod))
const moveNote = flat(await main.eval(text('[data-role=move-note]')))
await main.eval(click('[data-role=move-confirm]'))
await main.until('ушла из первого', `!document.querySelector('dialog[open]') && !${row('mail.example.com')}`, 10000)
await b.until('перенесённая у b', `${text(LIST)}.includes('mail.example.com')`, 30000)
const moved = (await core(main, 'list')).find((e) => e.scope === prod && e.site === 'mail.example.com')
if (moved?.change !== 'todo') throw new Error('перенесённая запись не в «Что сменить»: ' + moved?.change)
await openCard(b, 'mail.example.com')
if (await b.eval(has('dialog[open] [data-role=move], dialog[open] [data-role=change]'))) throw new Error('у b есть правки в «Проде»')
await closeAll(b)
const known = (await core(b, 'info')).vaults.map((v) => v.title || 'без названия').join(', ')
await main.eval(click('[role=tablist] [data-tab=all]'))
await b.eval(click('[role=tablist] [data-tab=all]'))
say(`перенос: «${moveNote}»; у b запись появилась, править её он не может; вкладки main: ${await tabs(main)}; сундуки b: ${known}`)

// Генератор: кубик в форме, «Другой» меняет пароль, «Подставить» кладёт его в поле
await openAdd(main)
await main.eval(click(`${ADD} [data-role=generate]`))
await main.until('генератор', has('[data-role=generated]'), 5000)
const gen1 = await main.eval(`document.querySelector('[data-role=generated]').textContent`)
await main.eval(click('[data-role=another]'))
const gen2 = await main.eval(`document.querySelector('[data-role=generated]').textContent`)
await main.eval(click('[data-role=use-password]'))
const genField = await main.eval(`document.querySelector('${ADD} [name=password]').value`)
await closeAll(main)
if (gen1 === gen2 || genField !== gen2) throw new Error('генератор: в поле не тот пароль')
say(`генератор: ${gen2.length} знаков, «Другой» меняет, «Подставить» кладёт в поле`)

// Копия и загрузка. Диалог системы отсюда не нажать, поэтому текст копии берём у ядра, а файл подкладываем в поле выбора
const feed = (name, body) => `(async () => {
  const d = new DataTransfer()
  d.items.add(new File([${JSON.stringify(body)}], ${JSON.stringify(name)}))
  const i = document.querySelector('[data-role=import-file]')
  i.files = d.files
  i.dispatchEvent(new Event('change', { bubbles: true }))
  return true
})()`
const COPY_PASSWORD = 'пароль копии для прохода'
const personalOf = `window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.filter((e) => e.scope === 'personal' && !e.trashed).length)`
await main.eval(
  `window.__TAURI__.core.invoke('core_call', { method: 'put', params: { scope: 'personal', site: 'copy.example', login: 'u', password: 'copy-secret' } })`
)
const copyText = await main.eval(
  `window.__TAURI__.core.invoke('core_call', { method: 'exportCopy', params: { scopes: ['personal'], password: ${JSON.stringify(COPY_PASSWORD)} } }).then((r) => r.text)`
)
const bBefore = await b.eval(personalOf)
await b.eval(click('[data-role=settings]'))
await b.until('настройки', has('dialog[open] [data-tab=devices]'), 5000)
await b.eval(click('dialog[open] [data-tab=devices]'))
await b.until('загрузка копии', has('[data-role=import]'), 5000)
await b.eval(click('[data-role=import]'))
await b.until('окно загрузки', has('[data-role=import-file]'), 5000)
await b.eval(feed('копия.sekret', copyText))
await b.until('пароль копии', has('[name=copyPassword]'), 5000)
await b.eval(fill('[name=copyPassword]', COPY_PASSWORD))
await b.eval(click('[data-role=import-open]'))
await b.until('список из копии', has('[data-role=import-list]'), 15000)
await b.eval(click('[data-role=import-load]'))
await b.until('копия загружена', `!${has('[data-role=import-list]')}`, 10000)
const bCopied = await b.eval(personalOf)
await b.eval(click('[data-role=import]'))
await b.until('окно загрузки CSV', has('[data-role=import-file]'), 5000)
await b.eval(feed('Chrome.csv', 'name,url,username,password\nx,https://csv-one.example,u,"p,1"\ny,https://csv-two.example,u,p2\n'))
await b.until('список из CSV', has('[data-role=import-list]'), 5000)
await b.eval(click('[data-role=import-load]'))
await b.until('CSV загружен', `!${has('[data-role=import-list]')}`, 10000)
const bAll = await b.eval(personalOf)
await b.eval(`(document.querySelectorAll('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true }))), true)`)
if (bCopied <= bBefore || bAll !== bCopied + 2) throw new Error(`загрузка: личных было ${bBefore}, после копии ${bCopied}, после CSV ${bAll}`)
say(`копия и загрузка: личных у b было ${bBefore}, из копии main стало ${bCopied}, из CSV ${bAll}`)

// Отзыв сразу из двух сундуков: b есть в «Проде» и в «Складе». Отзывая из «Прода», main видит «Склад» уже отмеченным
const store = await core(main, 'vaultCreate', { title: 'Склад' })
await core(b, 'vaultJoin', { invite: (await core(main, 'invite', { scope: store, role: 'member' })).code })
await main.until('заявка в «Склад»', `window.__TAURI__.core.invoke('core_call', { method: 'requests' }).then((l) => l.length > 0)`, 90000)
await core(main, 'admit', { key: (await core(main, 'requests'))[0].key })
await main.until(
  'знак b в «Складе»',
  `window.__TAURI__.core.invoke('core_call', { method: 'members', params: { scope: '${store}' } }).then((l) => l.length === 2 && l.every((m) => m.mark))`,
  60000
)
if (await main.eval(has('[data-role=lock-page]'))) {
  await main.eval(fill('[data-role=unlock-form] [name=pin]', PIN_A))
  await main.until('main открыт', has(LIST), 10000)
}
await tabMenu(main, prod, 'members')
await main.until('b в «Проде»', has('[data-member] [data-role=revoke]'), 5000)
await main.eval(click('[data-member] [data-role=revoke]'))
await main.until('«Склад» отмечен', `document.querySelector('[data-role=elsewhere] [name="${store}"]')?.checked`, 10000)
const both = flat(await main.eval(text('[data-role=revoke-confirm]')))
await main.eval(click('[data-role=revoke-confirm]'))
await b.until(
  'b отозван из обоих',
  `window.__TAURI__.core.invoke('core_call', { method: 'info' }).then((i) => ['Прод', 'Склад'].every((t) => i.vaults.some((v) => v.title === t && v.revoked)))`,
  60000
)
await main.eval(`(document.querySelectorAll('dialog[open]').forEach((d) => d.dispatchEvent(new Event('cancel', { cancelable: true }))), true)`)
say(`отзыв из двух сундуков: кнопка «${both}», у b стёрты «Прод» и «Склад»`)

// Лист восстановления: main делает лист, b стирает свой сундук («Забыли пин-код») и по словам становится админом.
// Печать листа проверяем через CDP: PDF должен содержать только лист
const unlockIf = async (page, pin) => {
  if (!(await page.eval(has('[data-role=lock-page]')))) return
  await page.eval(fill('[data-role=unlock-form] [name=pin]', pin))
  await page.eval(`(document.querySelector('[data-role=unlock-form]').requestSubmit(), true)`)
  await page.until('замок снят', `!${has('[data-role=lock-page]')}`, 10000)
}
await unlockIf(main, PIN_A)
await main.eval(click('[data-role=settings]'))
await main.until('настройки', has('dialog[open] [data-tab=admin]'), 5000)
await main.eval(click('dialog[open] [data-tab=admin]'))
await main.until('кнопка листа', has('dialog[open] [data-role=sheet-create]'), 5000)
await main.eval(click('[data-role=sheet-create]'))
await main.until('слова листа', `document.querySelectorAll('[data-role=sheet-words] li').length === 24`, 10000)
const words = await main.eval(`[...document.querySelectorAll('[data-role=sheet-words] li')].map((li) => li.innerText.trim()).join(' ')`)
const pdf = await main.send('Page.printToPDF', { printBackground: false })
if (pdf.result?.data) (await import('node:fs')).writeFileSync('.data/sheet.pdf', Buffer.from(pdf.result.data, 'base64'))
await main.eval(click('[data-role=sheet-done]'))
await main.until('лист сделан', `${text('[data-role=sheet-state]')} === 'лист сделан'`, 5000)
await main.eval(`(document.querySelector('dialog[open]').dispatchEvent(new Event('cancel')), true)`)

if (!(await b.eval(has('[data-role=lock-page]')))) await b.eval(click('[data-role=lock]'))
await b.until('замок в b перед сбросом', has('[data-role=forgot]'), 5000)
await b.eval(click('[data-role=forgot]'))
await b.until('кнопка сброса', has('[data-role=reset]'), 5000)
await b.eval(click('[data-role=reset]'))
await b.until('b стёрт', has('[data-role=way-recover]'), 15000)
await b.eval(click('[data-role=way-recover]'))
await b.until('поле слов', has('[name=words]'), 3000)
await b.eval(fill('[name=name]', 'Владимир, новый ПК'))
await b.eval(fill('[name=pin]', PIN_B))
await b.eval(fill('[name=pin2]', PIN_B))
await b.eval(fill('[name=words]', words.replace(/^\S+/, 'абонент')))
await b.eval(click('[data-role=recover]'))
await b.until(
  'ошибка в словах замечена',
  `document.body.innerText.includes('Слова не сходятся') || document.body.innerText.includes('СЛОВА НЕ СХОДЯТСЯ')`,
  5000
)
await b.eval(fill('[name=words]', words))
const recoverAt = Date.now()
await b.eval(click('[data-role=recover]'))
await b.until('b восстановлен', has(LIST), 90000)
await b.until('b админ', `${text('[data-role=status]')}.toLowerCase().includes('админ')`, 30000)
await b.until('записи у b', `${text(LIST)}.includes('srv.example.com')`, 30000)
const recoverMs = Date.now() - recoverAt
await unlockIf(main, PIN_A)
// На «Все» в статусе число сундуков, роль — на вкладке сундука
await main.eval(click('[role=tablist] [data-tab=shared]'))
await main.until('main — участник', `${text('[data-role=status]')}.toLowerCase().includes('участник')`, 30000)
const oldNote = flat(await main.eval(`[...document.querySelectorAll('[data-role=handover]')].map((e) => e.innerText).join(' / ')`))
if (!oldNote.toLowerCase().includes('общее: это устройство больше не админ')) throw new Error('у прежнего админа нет полосы о первом сундуке: ' + oldNote)
const newNote = flat(await b.eval(text('[data-role=handover]')))
say(`лист восстановления: b по 24 словам стал админом за ${recoverMs} мс, записи на месте; у прежнего админа «${oldNote}»; у нового «${newNote}»`)

say('время до списка: main «' + (await main.eval(`document.querySelector('[data-role=version]').title`)) + '», b «' + (await b.eval(`document.querySelector('[data-role=version]').title`)) + '»')
console.log('ПРОХОД ПРОЙДЕН')
process.exit(0)
