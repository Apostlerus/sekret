// Пин-код устройства: из него выводится ключ, которым зашифрован ключ сундука на диске.
//
// Ключ сундука (encryptionKey базы) Autobase хранит в своём хранилище. Без пин-кода он лежал бы там открытым:
// кто скопирует папку данных, прочитает пароли. Поэтому Autobase получает blindEncryption (штатная возможность
// Autobase): ключ сундука хранится зашифрованным ключом из пин-кода, а в state.json его нет вовсе.
//
// Ключ из пин-кода — Argon2id (crypto_pwhash), соль и параметры в lock.json. Там же «проверка»: известный текст,
// зашифрованный тем же ключом, — по ней ядро узнаёт, верен ли пин-код, не трогая хранилище.
// Смена пин-кода: ключ сундука в хранилище Autobase зашифрован старым ключом. Новый lock.json хранит старый ключ,
// зашифрованный новым (rotateFrom); при следующем открытии базы blind.decrypt расшифровывает им и отвечает
// rotated: true — Autobase сам перешифровывает ключ сундука новым ключом. После этого rotateFrom стирается.
// Если ядро упадёт посередине, rotateFrom остаётся, и перешифровка случится при следующем открытии.
// Неверные попытки считаются в lock.json; пауза после каждой неверной растёт ступенями (STEPS): опечатки не мешают,
// а перебор упирается в сутки. Верный пин-код обнуляет счёт. Это защита от того, кто сидит
// за компьютером; от того, кто скопировал папку, защищает только длина пин-кода (не меньше 4 знаков: 4 цифры перебираются быстро, длиннее — надёжнее).
const fs = require('fs')
const path = require('path')
const sodium = require('sodium-native')
const b4a = require('b4a')

const MIN_LENGTH = 4
// После скольких неверных подряд — какая пауза перед следующей попыткой (выбор Владимира, 18.12.2026)
const SEC = 1000
const STEPS = [
  [10, 1 * SEC],
  [100, 5 * SEC],
  [200, 60 * SEC],
  [300, 5 * 60 * SEC],
  [500, 60 * 60 * SEC],
  [1000, 24 * 60 * 60 * SEC]
]
// Пауза после failures неверных подряд и сколько ещё попыток до следующей ступени
function pauseAfter(failures) {
  let pause = 0
  for (const [from, ms] of STEPS) if (failures >= from) pause = ms
  const next = STEPS.find(([from]) => failures < from)
  return { pause, left: next ? next[0] - failures : 0 }
}
const CHECK = b4a.from('sekret-pin-check-v1')
// Argon2id: 3 прохода, 64 МБ — около полусекунды на обычном компьютере
const OPS = 3
const MEM = 64 * 1024 * 1024

const hex = (buf) => b4a.toString(buf, 'hex')
const unhex = (str) => b4a.from(str, 'hex')

function derive(pin, salt, ops, mem) {
  const key = b4a.alloc(sodium.crypto_secretbox_KEYBYTES)
  sodium.crypto_pwhash(key, b4a.from(String(pin).normalize('NFC')), salt, ops, mem, sodium.crypto_pwhash_ALG_ARGON2ID13)
  return key
}

function seal(plain, key) {
  const out = b4a.alloc(sodium.crypto_secretbox_NONCEBYTES + plain.byteLength + sodium.crypto_secretbox_MACBYTES)
  const nonce = out.subarray(0, sodium.crypto_secretbox_NONCEBYTES)
  sodium.randombytes_buf(nonce)
  sodium.crypto_secretbox_easy(out.subarray(nonce.byteLength), plain, nonce, key)
  return out
}

function unseal(boxed, key) {
  const nonce = boxed.subarray(0, sodium.crypto_secretbox_NONCEBYTES)
  const box = boxed.subarray(nonce.byteLength)
  if (box.byteLength < sodium.crypto_secretbox_MACBYTES) return null
  const out = b4a.alloc(box.byteLength - sodium.crypto_secretbox_MACBYTES)
  return sodium.crypto_secretbox_open_easy(out, box, nonce, key) ? out : null
}

function checkPin(pin) {
  if (typeof pin !== 'string' || [...pin].length < MIN_LENGTH) throw new Error(`Пин-код — не меньше ${MIN_LENGTH} знаков`)
}

class Pin {
  constructor(dir) {
    this.file = path.join(dir, 'lock.json')
    this.key = null
  }

  read() {
    try {
      return JSON.parse(fs.readFileSync(this.file, 'utf8'))
    } catch {
      return null
    }
  }

  write(lock) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true })
    fs.writeFileSync(this.file, JSON.stringify(lock))
  }

  exists() {
    return this.read() !== null
  }

  // Сколько миллисекунд ждать до следующей попытки
  wait() {
    const lock = this.read()
    return lock ? Math.max(0, (lock.waitUntil || 0) - Date.now()) : 0
  }

  // Новый пин-код. Ключ из него остаётся в памяти ядра до выхода
  create(pin) {
    checkPin(pin)
    const salt = b4a.alloc(sodium.crypto_pwhash_SALTBYTES)
    sodium.randombytes_buf(salt)
    const key = derive(pin, salt, OPS, MEM)
    this.write({ v: 1, salt: hex(salt), ops: OPS, mem: MEM, check: hex(seal(CHECK, key)), failures: 0, waitUntil: 0 })
    this.key = key
  }

  // Верен ли пин-код. Неверный — считается попыткой; после пяти подряд — пауза
  verify(pin) {
    const lock = this.read()
    if (!lock) throw new Error('Пин-код ещё не задан')
    const wait = Math.max(0, (lock.waitUntil || 0) - Date.now())
    if (wait > 0) return { ok: false, wait }
    const key = derive(String(pin || ''), unhex(lock.salt), lock.ops, lock.mem)
    const plain = unseal(unhex(lock.check), key)
    if (plain && b4a.equals(plain, CHECK)) {
      if (lock.failures) this.write({ ...lock, failures: 0, waitUntil: 0 })
      this.key = key
      return { ok: true }
    }
    const failures = (lock.failures || 0) + 1
    const { pause, left } = pauseAfter(failures)
    this.write({ ...lock, failures, waitUntil: pause ? Date.now() + pause : 0 })
    return { ok: false, left, wait: pause }
  }

  // Сменить пин-код: старый проверяется как обычная попытка ({ ok: false, left, wait } — неверный).
  // Ключ сундука перешифрует Autobase при следующем открытии базы — см. rotateFrom выше
  change(oldPin, newPin) {
    checkPin(newPin)
    const res = this.verify(oldPin)
    if (!res.ok) return res
    const lock = this.read()
    // Старый ключ: если прошлая смена не дошла до конца, ключ сундука всё ещё под ним
    const pending = lock.rotateFrom ? unseal(unhex(lock.rotateFrom), this.key) : null
    const oldKey = pending || this.key
    const salt = b4a.alloc(sodium.crypto_pwhash_SALTBYTES)
    sodium.randombytes_buf(salt)
    const key = derive(newPin, salt, OPS, MEM)
    this.write({ v: 1, salt: hex(salt), ops: OPS, mem: MEM, check: hex(seal(CHECK, key)), failures: 0, waitUntil: 0, rotateFrom: hex(seal(oldKey, key)) })
    this.key = key
    return { ok: true }
  }

  // Ключ сундука перешифрован новым ключом: старый больше не нужен
  rotated() {
    const lock = this.read()
    if (lock && lock.rotateFrom) {
      delete lock.rotateFrom
      this.write(lock)
    }
  }

  // Для Autobase: как шифровать и расшифровывать ключ сундука в его хранилище
  blind() {
    const key = this.key
    if (!key) throw new Error('Пин-код не введён')
    const lock = this.read()
    const oldKey = lock && lock.rotateFrom ? unseal(unhex(lock.rotateFrom), key) : null
    return {
      encrypt: async (value) => ({ type: 1, value: seal(value, key) }),
      decrypt: async ({ value }) => {
        const plain = unseal(value, key)
        if (plain) return { value: plain, rotated: false }
        const old = oldKey && unseal(value, oldKey)
        if (old) return { value: old, rotated: true }
        throw new Error('Ключ сундука не расшифровался: пин-код не тот')
      }
    }
  }
}

module.exports = { Pin, MIN_LENGTH, pauseAfter }
