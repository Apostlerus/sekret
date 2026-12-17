// Открытие базы Autobase и уход за голосованием.
// Взято из Kot (F:\projects\kot\core\base.js, версия 0.14.3): askForWriters, countOwnVote, nudge, turn, keepVoting.
// Почему они нужны, подробно написано там; здесь только короткие пометки.
const Autobase = require('autobase')
const Hyperbee = require('hyperbee')
const b4a = require('b4a')

function openView(store) {
  return new Hyperbee(store.get('view'), {
    extension: false,
    keyEncoding: 'utf-8',
    valueEncoding: 'json'
  })
}

// encryptionKey — ключ сундука: при создании и входе. Дальше Autobase берёт его из своего хранилища,
// где он лежит зашифрованным через blindEncryption (core/pin.js)
async function openBase(store, { key = null, encryptionKey = null, blindEncryption = null, ackInterval = 1000, wakeup, apply }) {
  if (!encryptionKey && !blindEncryption) throw new Error('Базу без ключа шифрования открыть нельзя')
  const base = new Autobase(store, key, {
    open: openView,
    apply,
    optimistic: true,
    valueEncoding: 'json',
    encrypted: true,
    encryptionKey,
    blindEncryption,
    ackInterval,
    wakeup
  })
  await base.ready()
  base.on('update', () => countOwnVote(base))
  countOwnVote(base)
  if (ackInterval > 0) keepVoting(base, ackInterval)
  askForWriters(base)
  return base
}

// Журнал вошедшего устройства, пока вход не закреплён, из базы не виден: о нём спрашивают по протоколу пробуждения
const ASK_AFTER = 300
function askForWriters(base) {
  const { key, discoveryKey } = base.wakeupCapability
  const asked = new WeakMap()
  let timer = null
  const ask = () => {
    if (base.closing || base.length === 0) return
    for (const peer of session.peers) {
      if (!peer.active || asked.get(peer) === base.length) continue
      asked.set(peer, base.length)
      session.lookup(peer)
    }
  }
  const later = () => {
    clearTimeout(timer)
    timer = setTimeout(ask, ASK_AFTER)
  }
  const session = base.wakeupProtocol.session(key, {
    discoveryKey,
    onpeeractive(peer) {
      asked.delete(peer)
      later()
    }
  })
  base.on('update', later)
  later()
  base.once('close', () => {
    clearTimeout(timer)
    session.destroy()
  })
}

// Autobase 7.28.2 забывает снять паузу со счёта своих подписей после догона истории
function countOwnVote(base) {
  const own = base._applyState && base._applyState.localCheckpoint
  if (own && own.paused === true) own.resume()
}

const NUDGES = 4
const pending = (base) => base.view.core.signedLength < base.view.core.length

// Пустая запись, когда голосование остановилось само
async function nudge(base) {
  if (!base.ackable || !base.writable || !pending(base)) return false
  if (base.heads().every((head) => b4a.equals(head.key, base.local.key))) return false
  await base.append(null)
  return true
}

function turn(base) {
  const place = base.heads().findIndex((head) => b4a.equals(head.key, base.local.key))
  return place === -1 ? 0 : place
}

function keepVoting(base, interval) {
  let timer = null
  let busy = false
  let state = ''
  let done = 0

  const tick = async () => {
    timer = null
    if (busy || base.closing || done === NUDGES) return
    busy = true
    try {
      if (await nudge(base)) done++
    } catch {
      // база закрывается
    } finally {
      busy = false
    }
  }
  const wait = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    if (base.closing || !pending(base)) return
    const now = base.view.core.signedLength + '/' + base.view.core.length
    if (now !== state) {
      state = now
      done = 0
    }
    if (done === NUDGES) return
    timer = setTimeout(tick, interval * (2.5 + 2 * (turn(base) + done) + Math.random()))
    if (timer.unref) timer.unref()
  }

  base.on('update', wait)
  base.once('close', () => clearTimeout(timer))
  wait()
}

module.exports = { openBase }
