// Проход двух окон: второе устройство одного человека (tools/walk.mjs — команда). Запуск окон — как там,
// затем PHASE=fresh node tools/walk-devices.mjs 9301. PHASE=old и PHASE=keep — проверка перехода со старой сборки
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

// Фаза: old — сборка 0.0.18, два отдельных сундука; keep — новая сборка на тех же данных; fresh — новая установка
const phase = process.env.PHASE
const call = (p, method, params) =>
  p.eval(`window.__TAURI__.core.invoke('core_call', { method: ${JSON.stringify(method)}, params: ${JSON.stringify(params || {})} })`)
const create = async (p, name, pin) => {
  // У старой сборки (фаза old) вопроса нет: поля сразу на первом экране
  await p.until('вход', has('[data-role=way-create],[data-role=create]'))
  if (await p.eval(has('[data-role=way-create]'))) await p.eval(click('[data-role=way-create]'))
  await p.until('новый сундук', has('[data-role=create]'), 3000)
  await p.eval(fill('[name=name]', name))
  await p.eval(fill('[name=pin]', pin))
  await p.eval(fill('[name=pin2]', pin))
  await p.eval(click('[data-role=create]'))
  await p.until('сундук', has(LIST))
}
const add = (p, site, scope) => call(p, 'put', { scope, site, login: 'u', password: 'p-' + site, note: '', fields: [], tabs: [] })
const openSettings = async (p) => {
  await p.eval(click('[data-role=settings]'))
  await p.until('настройки', has('dialog[open] [data-tab=devices]'), 5000)
  await p.eval(click('dialog[open] [data-tab=devices]'))
  await p.until('раздел устройств', has('[data-role=device-list],[data-role=device-joining]'), 5000)
}
const closeAll = (p) => p.eval(`[...document.querySelectorAll('dialog[open]')].reverse().forEach((d) => d.dispatchEvent(new Event('cancel'))), true`)
const getCode = async (p) => {
  await openSettings(p)
  await p.until('кнопка готова', `!document.querySelector('[data-role=device-add]').disabled`, 10000)
  await p.eval(click('[data-role=device-add]'))
  await p.until('код', has('[name=deviceCode]'), 20000)
  const c = await p.eval(`document.querySelector('[name=deviceCode]').value`)
  await closeAll(p)
  return c
}
const connect = async (p) => {
  await p.until('заявка', has('[data-role=requests] [data-role=admit]'), 90000)
  const t = flat(await p.eval(text('[data-role=requests]')))
  await p.eval(click('[data-role=requests] [data-role=admit]'))
  return t
}
if (phase === 'old') {
  await create(main, 'Владимир, ПК', '271828')
  await create(b, 'Владимир, ноутбук', '3141')
  await add(main, 'lichnoe-pk.example', 'personal')
  await add(main, 'obshee.example', 'shared')
  await add(b, 'lichnoe-nout.example', 'personal')
  await add(b, 'lichnoe-pk.example', 'personal')
  say('старая сборка: два отдельных сундука')
  process.exit(0)
}
if (phase === 'keep') {
  for (const [p, pin, n] of [
    [main, '271828', 'wa'],
    [b, '3141', 'wb']
  ]) {
    await p.until('замок', has('[data-role=lock-page]'))
    const t = Date.now()
    await p.eval(fill('[data-role=lock-page] input', pin))
    await p.eval(`(document.querySelector('[data-role=lock-page] form').requestSubmit(), true)`)
    await p.until('открылся ' + n, has(LIST), 30000)
    say(`${n}: сундук 0.0.18 открылся за ${Date.now() - t} мс, записей ${(await call(p, 'list')).length}`)
  }
  const code = await getCode(main)
  await openSettings(b)
  await b.eval(click('[data-role=device-join-show]'))
  await b.until('окно кода', has('[name=deviceJoinCode]'), 3000)
  await b.eval(fill('[name=deviceJoinCode]', code))
  await b.eval(click('[data-role=device-join]'))
  await b.until('ждёт', has('[data-role=device-joining]'), 20000)
  say('b: «' + flat(await b.eval(text('[data-role=device-joining]'))) + '»')
  say('main: «' + (await connect(main)) + '»')
  await b.until(
    'записи слились',
    `${text(LIST)}.includes('lichnoe-pk.example') && window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.filter((e) => e.scope === 'personal').length === 2)`,
    60000
  )
  await main.until('main видит личное b', `${text(LIST)}.includes('lichnoe-nout.example')`, 30000)
  say('личные записи слились: у обоих по 2')
  process.exit(0)
}
await create(main, 'Владимир, ПК', '271828')
await add(main, 'lichnoe.example', 'personal')
await add(main, 'obshee.example', 'shared')
const code = await getCode(main)
say('код: ' + code.length + ' знаков, ' + code.slice(0, 3))
await b.until('первый вопрос', has('[data-role=way-invite]'))
await b.eval(click('[data-role=way-invite]'))
await b.until('вход', has('[data-role=join]'), 3000)
await b.eval(fill('[name=name]', 'Владимир, ноутбук'))
await b.eval(fill('input[name=invite]', code))
await b.eval(fill('[name=pin]', '3141'))
await b.eval(fill('[name=pin2]', '3141'))
const t = Date.now()
await b.eval(click('[data-role=join]'))
await b.until('ждёт', has('[data-role=own-waiting]'), 15000)
say('b: «' + flat(await b.eval(text('[data-role=own-waiting]'))) + '»')
say('main: «' + (await connect(main)) + '»')
await b.until('открылся', has(LIST), 60000)
await b.until('обе записи', `${text(LIST)}.includes('lichnoe.example') && ${text(LIST)}.includes('obshee.example')`, 30000)
say(`b: обе записи через ${Date.now() - t} мс после кода, статус «${await b.eval(text('[data-role=status]'))}»`)
// Второй сундук, созданный на одном своём компьютере, приходит на другой сам
const prod = await call(main, 'vaultCreate', { title: 'Прод' })
await add(main, 'prod.example', prod)
const prodAt = Date.now()
await b.until(
  '«Прод» у b',
  `[...document.querySelectorAll('[role=tablist] [role=tab]')].some((t) => t.innerText.toLowerCase().startsWith('прод')) && ${text(LIST)}.includes('prod.example')`,
  90000
)
say(`b: сундук «Прод» с записью пришёл сам через ${Date.now() - prodAt} мс`)
await openSettings(b)
await b.until('два устройства', `document.querySelectorAll('[data-device]').length === 2`, 20000)
say('b, список: «' + flat(await b.eval(text('[data-role=device-list]'))) + '»')
await b.eval(click('[data-role=device-remove]'))
await b.until('вопрос', has('[data-role=device-remove-confirm]'), 3000)
await b.eval(click('[data-role=device-remove-confirm]'))
await main.until('main отключён', has('[data-role=personal-off]') + ' && ' + has('[data-role=revoked]'), 60000)
say('main: «' + flat(await main.eval(text('[data-role=personal-off]'))).slice(0, 120) + '…»')
await closeAll(b)
await b.until('b на месте', `${text(LIST)}.includes('lichnoe.example')`, 20000)
await b.until('Что сменить', has('[role=tablist] [data-tab=change]'), 10000)
// Сундуки отзываются по очереди: первый уже стёрт, «Прод» следом
const goneAt = Date.now()
await main.until('у main не осталось записей', `window.__TAURI__.core.invoke('core_call', { method: 'list' }).then((l) => l.length === 0)`, 60000)
const off = (await call(main, 'info')).vaults.filter((v) => v.revoked).length
if (off !== 2) throw new Error('отозвано сундуков: ' + off)
say(`main: стёрты оба сундука, последний ещё через ${Date.now() - goneAt} мс`)
await main.eval(click('[data-role=personal-renew]'))
await main.until('плашка ушла', '!' + has('[data-role=personal-off]'), 10000)
say('main: «Начать заново» работает')
process.exit(0)
