// Проход двух окон Секретницы без мыши: через отладочный порт WebView2 (CDP).
// Окна запускать с WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=<порт>.
// Сценарий: main создаёт сундук, b входит по приглашению, main добавляет запись с сайтом,
// b видит её и меняет пароль через «Сменить», main видит версию 2.
// Запуск: node tools/walk.mjs 9301 [9302]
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
    pages[title.endsWith('— b') ? 'b' : 'main'] = p
  }
}
if (!pages.main || !pages.b) throw new Error('нашлись окна: ' + Object.keys(pages).join(', '))
const { main, b } = pages
say('оба окна найдены')

const visible = (id) => `!document.getElementById('${id}').classList.contains('hidden')`
const text = (id) => `document.getElementById('${id}').textContent`
// Значение в поле — как при вводе с клавиатуры: событие input для поиска и подобного
const fill = (sel, v) =>
  `(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.focus(); el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true })()`
const click = (sel) => `(document.querySelector(${JSON.stringify(sel)}).click(), true)`

await main.until('экран настройки в main', visible('setup'))
await b.until('экран настройки в b', visible('setup'))

await main.eval(click('#create'))
await main.until('main открыл сундук', visible('app'))
say('main: сундук создан')

// Приглашение — то же, что копирует кнопка «Пригласить»
const invite = await main.eval("window.__TAURI__.core.invoke('core_call', { method: 'info' }).then((i) => i.invite)")
say('приглашение: ' + invite.length + ' знаков')

await b.eval(fill('#joinInvite', invite))
await b.eval(click('#join'))
await b.until('b вошёл', visible('app'))
await b.until('b принят', `${text('status')}.includes('принято')`)
say('b: вошёл, статус «' + (await b.eval(text('status'))) + '»')

await main.eval(fill('#add [name=title]', 'Почта бухгалтерии'))
await main.eval(fill('#add [name=site]', 'mail.example.com'))
await main.eval(fill('#add [name=login]', 'buh@example.com'))
await main.eval(fill('#add [name=password]', 'odin-dva-tri'))
const added = Date.now()
await main.eval("(document.getElementById('add').requestSubmit(), true)")
await main.until('запись в main', `${text('list')}.includes('Почта бухгалтерии')`)
await b.until('запись дошла до b', `${text('list')}.includes('mail.example.com')`)
say(`b увидел запись через ${Date.now() - added} мс: «${await b.eval("document.querySelector('#list .row').innerText.replace(/\\s+/g, ' ')")}»`)

// «Сменить» в b открывает prompt: отвечаем на него через CDP
await b.send('Page.enable')
b.onDialog = () => b.send('Page.handleJavaScriptDialog', { accept: true, promptText: 'novyi-parol' })
const edited = Date.now()
await b.eval("(setTimeout(() => document.querySelector('#list .row button').click()), true)")
await main.until('правка b дошла до main', `${text('list')}.includes('версия 2')`)
say(`main увидел версию 2 через ${Date.now() - edited} мс: «${await main.eval("document.querySelector('#list .row').innerText.replace(/\\s+/g, ' ')")}»`)

const list = await main.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' })")
const e = list[0]
if (e.password !== 'novyi-parol' || e.site !== 'mail.example.com' || e.version !== 2) throw new Error('не та запись: ' + JSON.stringify(e))
say('в main пароль новый, сайт на месте, версия 2')

// Личное: запись со вкладки «Личное» в main не должна дойти до b
await main.eval(click('#tabs [data-tab=personal]'))
if ((await main.eval("document.querySelector('#add [name=scope]').value")) !== 'personal') throw new Error('на вкладке «Личное» форма не личная')
await main.eval(fill('#add [name=title]', 'Мой банк'))
await main.eval(fill('#add [name=site]', 'bank.example.com'))
await main.eval(fill('#add [name=login]', 'vladimir'))
await main.eval(fill('#add [name=password]', 'lichnyi'))
await main.eval("(document.getElementById('add').requestSubmit(), true)")
await main.until('личная запись в main', `${text('list')}.includes('Мой банк')`)
const tabs = (p) => p.eval("[...document.querySelectorAll('#tabs button')].map((b) => b.innerText.replace(/\\s+/g, ' ')).join(' | ')")
say('main, вкладка «Личное»: «' + (await main.eval(text('list'))).replace(/\s+/g, ' ').trim() + '»')
await main.eval(click('#tabs [data-tab=shared]'))
if ((await main.eval(text('list'))).includes('Мой банк')) throw new Error('личная запись видна на вкладке «Общее»')
// b успел бы получить запись за это время: общая запись доходила за ~5 с
await sleep(8000)
await b.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' }).then(() => true)")
const bList = await b.eval("window.__TAURI__.core.invoke('core_call', { method: 'list' })")
if (bList.some((e) => e.title === 'Мой банк')) throw new Error('личная запись дошла до b')
say('через 8 с у b записей: ' + bList.length + ', личной записи main среди них нет')
say('вкладки main: ' + (await tabs(main)) + '; b: ' + (await tabs(b)))
say('время до списка: main «' + (await main.eval(text('timing'))) + '», b «' + (await b.eval(text('timing'))) + '»')
console.log('ПРОХОД ПРОЙДЕН')
process.exit(0)
