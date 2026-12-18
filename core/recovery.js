// Лист восстановления: 24 русских слова (BIP39, 32 байта), из них выводится пара ключей подписи. В сундуке лежит только
// открытый ключ (meta/recovery), сами слова нигде не хранятся: их показывают один раз.
//
// Восстановление на новом устройстве:
//   1. По открытому ключу считается тема сети; её держат все принятые устройства сундука.
//   2. Новое устройство шлёт просьбу: ключ своего журнала и открытый ключ одноразового ящика, обе подписи — ключом листа.
//   3. Любое принятое устройство проверяет подписи, пишет в базу recovery.claim (её подпись проверяет каждый в apply)
//      и отвечает адресом и ключом сундука, запечатанными в ящик просящего.
//
// Почему не blind-pairing, как у приглашений: его ответ может прочитать любой, кто знает открытый ключ листа, а его видел
// и отозванный участник. Здесь ответ открывает только тот, у кого слова: ящик подписан, подменить его нельзя.
// Чего это не закрывает: отозванный знает тему и может ответить своим, поддельным сундуком — прочитать настоящий не может.
const crypto = require('hypercore-crypto')
const sodium = require('sodium-native')
const b4a = require('b4a')
const c = require('compact-encoding')
const Protomux = require('protomux')
const { entropyToMnemonic, mnemonicToEntropy, normalizeMnemonic } = require('bip39-mnemonic')

const NS = 'sekret/recovery/'
const PROTOCOL = 'sekret/recovery'
const hashOf = (tag, ...parts) => crypto.hash([b4a.from(NS + tag), ...parts])
const hex = (buf) => b4a.toString(buf, 'hex')
const unhex = (str) => b4a.from(str, 'hex')
const isHex = (str, bytes) => typeof str === 'string' && str.length === bytes * 2 && /^[0-9a-f]+$/.test(str)

const keyPairOf = (entropy) => crypto.keyPair(hashOf('sign', entropy))
const topicOf = (sign) => hashOf('topic', unhex(sign))

function createSheet() {
  const entropy = crypto.randomBytes(32)
  return { words: entropyToMnemonic(entropy, { language: 'russian' }).split(' '), sign: hex(keyPairOf(entropy).publicKey) }
}

// Слова → 32 байта; номера и запятые, списанные вместе со словами, отбрасываются
function parseWords(text) {
  const words = normalizeMnemonic(
    String(text || '')
      .replace(/[\d.,;)]+/g, ' ')
      .replace(/ё/gi, 'е')
  )
    .split(' ')
    .filter(Boolean)
  if (words.length !== 24) throw new Error('В листе 24 слова, а здесь ' + words.length)
  try {
    return mnemonicToEntropy(words.join(' '))
  } catch {
    throw new Error('Слова не сходятся: проверьте, нет ли опечатки и тот ли порядок')
  }
}

const claimHash = (key) => hashOf('claim', unhex(key))
const askHash = (key, box) => hashOf('ask', unhex(key), unhex(box))

function verifyClaim(sign, key, sig) {
  if (!isHex(sign, 32) || !isHex(key, 32) || !isHex(sig, 64)) return false
  return crypto.verify(claimHash(key), unhex(sig), unhex(sign))
}
function verifyAsk(sign, ask) {
  if (!ask || !isHex(ask.box, 32) || !isHex(ask.boxSig, 64) || !verifyClaim(sign, ask.key, ask.sig)) return false
  return crypto.verify(askHash(ask.key, ask.box), unhex(ask.boxSig), unhex(sign))
}

// Просьба нового устройства и ящик для ответа (секрет ящика живёт только в памяти)
function createAsk(entropy, key, name) {
  const pair = keyPairOf(entropy)
  const pk = b4a.alloc(sodium.crypto_box_PUBLICKEYBYTES)
  const sk = b4a.alloc(sodium.crypto_box_SECRETKEYBYTES)
  sodium.crypto_box_keypair(pk, sk)
  const ask = {
    key,
    name,
    box: hex(pk),
    sig: hex(crypto.sign(claimHash(key), pair.secretKey)),
    boxSig: hex(crypto.sign(askHash(key, hex(pk)), pair.secretKey))
  }
  return { ask, box: { pk, sk }, sign: hex(pair.publicKey) }
}

// Канал листа на соединении. onask(ask, reply) — у участников; ask и onanswer(sealed) — у восстанавливающегося
function openChannel(conn, sign, { ask = null, onask = null, onanswer = null }) {
  const channel = Protomux.from(conn).createChannel({
    protocol: PROTOCOL,
    id: topicOf(sign),
    onopen: () => {
      if (ask) asks.send(ask)
    }
  })
  if (channel === null) return
  const asks = channel.addMessage({
    encoding: c.json,
    onmessage: (m) => {
      if (onask) onask(m, (sealed) => answers.send({ sealed }))
    }
  })
  const answers = channel.addMessage({
    encoding: c.json,
    onmessage: (m) => {
      if (onanswer && m && typeof m.sealed === 'string') onanswer(m.sealed)
    }
  })
  channel.open()
}

module.exports = { createSheet, parseWords, createAsk, verifyClaim, verifyAsk, openChannel, topicOf }
