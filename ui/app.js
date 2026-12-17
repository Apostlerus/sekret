// Окно прототипа: список записей, добавление, копирование щелчком, приглашение.
// Всё хранит ядро; сюда приходят только ответы и события (src-tauri/src/main.rs).
const { invoke } = window.__TAURI__.core
const { listen } = window.__TAURI__.event

const $ = (id) => document.getElementById(id)
const call = (method, params) => invoke('core_call', { method, params })

let entries = []
let info = null

function toast(text) {
  const t = $('toast')
  t.textContent = text
  t.classList.add('on')
  clearTimeout(toast.timer)
  toast.timer = setTimeout(() => t.classList.remove('on'), 1600)
}

async function copy(text, what) {
  await navigator.clipboard.writeText(text)
  toast(what + ' в буфере обмена')
}

 // Вкладка: all, shared или personal
let tab = 'all'
function setTab(next) {
  tab = next
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab)
  // Новая запись по умолчанию туда, где стоим; со вкладки «Все» — в общее
  $('add').scope.value = tab === 'personal' ? 'personal' : 'shared'
  render()
}

function render() {
  const q = $('search').value.trim().toLowerCase()
  const list = $('list')
  list.textContent = ''
  for (const b of document.querySelectorAll('#tabs button')) {
    const n = entries.filter((e) => b.dataset.tab === 'all' || e.scope === b.dataset.tab).length
    b.querySelector('.count').textContent = n ? String(n) : ''
  }
  for (const e of entries) {
    if (tab !== 'all' && e.scope !== tab) continue
    if (q && !(e.title + ' ' + (e.site || '') + ' ' + e.login).toLowerCase().includes(q)) continue
    const row = document.createElement('div')
    row.className = 'row'
    const badge = document.createElement('div')
    badge.className = e.scope === 'personal' ? 'badge personal' : 'badge'
    badge.title = e.scope === 'personal' ? 'Личное: видно только вам' : 'Общее: видно команде'
    badge.textContent = (e.title[0] || '?').toUpperCase()
    const title = document.createElement('div')
    title.innerHTML = '<div></div><div class="muted"></div>'
    title.children[0].textContent = e.title
    title.children[1].textContent =
      (e.site ? e.site + ' · ' : '') + (e.scope === 'personal' ? 'личное · ' : '') + 'версия ' + e.version + ' · ' + e.by
    const login = document.createElement('span')
    login.className = 'copy'
    login.textContent = e.login
    login.onclick = () => copy(e.login, 'Логин')
    const pw = document.createElement('span')
    pw.className = 'copy pw'
    pw.textContent = '••••••••'
    pw.onclick = () => copy(e.password, 'Пароль')
    const edit = document.createElement('button')
    edit.textContent = 'Сменить'
    edit.onclick = async () => {
      const next = prompt('Новый пароль для «' + e.title + '»', '')
      if (next === null) return
      await call('put', { scope: e.scope, id: e.id, title: e.title, site: e.site || '', login: e.login, password: next })
      await refresh()
    }
    row.append(badge, title, login, pw, edit)
    list.append(row)
  }
}

function renderStatus() {
  if (!info) return
  const who = info.accepted ? 'принято' : 'ждёт приёма'
  $('status').textContent = 'в сети: ' + info.peers + ' · ' + who + ' · записей в журнале: ' + info.length
}

async function refresh() {
  entries = await call('list')
  info = await call('info')
  render()
  renderStatus()
}

async function enter(params) {
  info = await call('open', params)
  $('setup').classList.add('hidden')
  $('app').classList.remove('hidden')
  $('search').focus()
  await refresh()
  const ms = await invoke('uptime_ms')
  $('timing').textContent = 'От запуска окна до списка: ' + ms + ' мс'
}

// Обновление (src-tauri/src/update.rs): плашка над списком, как в Kot
function renderUpdate(u) {
  if (!u) return
  if (u.current) $('version').textContent = '· версия ' + u.current
  const bar = $('update')
  if (u.state === 'loading') {
    $('updateTitle').textContent = 'Скачиваю версию ' + u.version + '…'
    $('updateNotes').textContent = u.notes || ''
    $('updateNow').classList.add('hidden')
  } else if (u.state === 'ready') {
    $('updateTitle').textContent = 'Версия ' + u.version + ' готова. Встанет при перезапуске или когда закроете окно.'
    $('updateNotes').textContent = u.notes || ''
    $('updateNow').classList.remove('hidden')
  } else {
    bar.classList.add('hidden')
    return
  }
  bar.classList.remove('hidden')
}

async function start() {
  await listen('update', ({ payload }) => renderUpdate(payload))
  renderUpdate(await invoke('update_status'))
  $('updateNow').onclick = async () => {
    $('updateNow').disabled = true
    $('updateTitle').textContent = 'Ставлю новую версию…'
    try {
      await invoke('update_now')
    } catch (e) {
      $('updateNow').disabled = false
      toast(String(e))
    }
  }
  await listen('core-event', async ({ payload }) => {
    if (payload.event === 'update') await refresh()
    if (payload.event === 'peers' && info) {
      info.peers = payload.data
      renderStatus()
    }
    if (payload.event === 'stopped') $('status').textContent = 'ядро остановилось'
  })

  if (await call('exists')) return enter()
  $('setup').classList.remove('hidden')
  $('create').onclick = () => enter().catch((e) => ($('setupErr').textContent = e))
  $('join').onclick = () => enter({ invite: $('joinInvite').value.trim() }).catch((e) => ($('setupErr').textContent = e))
}

$('search').addEventListener('input', render)
for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => setTab(b.dataset.tab)
$('copyInvite').onclick = () => copy(info.invite, 'Приглашение')
$('add').addEventListener('submit', async (ev) => {
  ev.preventDefault()
  const f = ev.target
  try {
    await call('put', { scope: f.scope.value, title: f.title.value, site: f.site.value, login: f.login.value, password: f.password.value })
    const scope = f.scope.value
    f.reset()
    f.scope.value = scope
    await refresh()
  } catch (e) {
    toast(String(e))
  }
})
// Печатать можно сразу, не щёлкая в поле поиска
document.addEventListener('keydown', (ev) => {
  if (ev.target.tagName === 'INPUT' || ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.length !== 1) return
  if ($('app').classList.contains('hidden')) return
  $('search').focus()
})

window.addEventListener('error', (e) => ($('fatal').textContent = 'Ошибка окна: ' + e.message))
window.addEventListener('unhandledrejection', (e) => ($('fatal').textContent = 'Ошибка окна: ' + e.reason))
$('fatal').textContent = 'Жду ядро…'
start().then(
  () => ($('fatal').textContent = ''),
  (e) => ($('fatal').textContent = 'Ошибка: ' + String(e))
)
