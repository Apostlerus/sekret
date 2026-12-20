// Сторож сети. Иногда сокет, открытый при запуске, нем: ответы на него не приходят вовсе, хотя новый сокет
// в ту же секунду работает. Hyperswarm сокет сам не меняет, и устройство остаётся без сети до перезапуска:
// заявка на вход не уходит, правки не ходят. Сторож это замечает и открывает сокет на другом порту.
// Темы, приглашения и заявки остаются на месте (suspend/resume у Hyperswarm).
//
// Замер 19.12.2026: роутер или провайдер примерно раз в минуту секунд 15 не пропускает новые соединения UDP. Сокет,
// открытый в это окно, нем навсегда; открытый до или после — работает. Поэтому первые попытки частые, чтобы попасть
// сразу за окно. Если интернета нет вовсе, смена сокета не поможет и не повредит: паузы растут до минуты.
//
// Вторая беда — объявление о себе: если оно пришлось на такое окно, Hyperswarm повторит его лишь через 10 минут,
// и новичок всё это время не видит пригласившего. Поэтому, когда сеть ожила, объявляемся заново, пока не удастся.
const PAUSES = [3, 3, 4, 5, 6, 8, 10, 15, 30, 60].map((s) => s * 1000)
const CHECK = 1000
const ANNOUNCE_AGAIN = 5000
const CLOSE_WAIT = 1500
const CLOSE_LIMIT = 3000
// Столько узлов DHT достаточно, чтобы объявление легло куда надо
const ENOUGH_NODES = 20

// Сеть молчит: ни одного узла DHT или все перестали отвечать, и живых соединений нет
const silent = (swarm) => swarm.connections.size === 0 && (swarm.dht.nodes.length === 0 || !swarm.dht.online)

// Остановка и закрытие ждут ответов на запросы, в том числе начатые уже по ходу дела: от немого сокета это
// десятки секунд. Поэтому, пока идёт act, обрываем всё, что висит. after — сколько мс сначала подождать по-хорошему
async function hurry(swarm, act, after = 0) {
  const start = Date.now()
  const { io } = swarm.dht
  await io.bind()
  let done = false
  const acting = act().finally(() => {
    done = true
  })
  while (!done) {
    if (!io._destroying && Date.now() - start >= after) await io.suspend()
    await Promise.race([acting.catch(() => {}), new Promise((resolve) => setTimeout(resolve, 50))])
  }
  return acting
}

// Объявиться по темам, которых ещё нет в heard; удачные туда попадают
async function announce(swarm, heard) {
  const topics = [...swarm.topics()].filter((topic) => !heard.has(topic))
  await Promise.all(topics.map(async (topic) => (await topic.refresh().catch(() => false)) && heard.add(topic)))
}

async function reopen(swarm) {
  const { io } = swarm.dht
  await hurry(swarm, () => swarm.suspend())
  // resume занял бы прежние порты, а нужен новый: забываем их. Полей для этого у dht-rpc нет, поэтому напрямую
  io._boundServerPort = 0
  io._boundClientPort = 0
  io.portRange = [0, 0]
  await swarm.resume()
}

// Возвращает { close }: закрывать swarm надо внутри него — он дождётся начатой смены сокета и не даст закрытию
// зависнуть, если сеть молчит
function watchNetwork(swarm, { onreopen = () => {}, pauses = PAUSES } = {}) {
  let since = Date.now()
  let tries = 0
  let working = null
  // Темы, по которым объявились с нынешнего сокета: у нового сокета набор новый. Тема, добавленная позже, в нём
  // не числится и тоже проверяется. announcing — идёт попытка
  let heard = new Set()
  let announcing = false
  let nextAnnounce = 0

  const timer = setInterval(() => {
    if (working || swarm.destroyed) return
    if (!silent(swarm)) {
      since = Date.now()
      tries = 0
      if (announcing || Date.now() < nextAnnounce || swarm.dht.nodes.length < ENOUGH_NODES) return
      announcing = true
      announce(swarm, heard).then(() => {
        announcing = false
        nextAnnounce = Date.now() + ANNOUNCE_AGAIN
      })
      return
    }
    if (Date.now() - since < pauses[Math.min(tries, pauses.length - 1)]) return
    tries++
    heard = new Set()
    working = reopen(swarm)
      .catch((err) => console.error('сеть', err.message))
      .then(() => {
        since = Date.now()
        working = null
        onreopen(tries)
      })
  }, CHECK)

  return {
    async close(act) {
      clearInterval(timer)
      // Сеть могла замолчать и только что, поэтому торопим и здесь
      const closing = Promise.resolve(working).then(() => hurry(swarm, act, silent(swarm) ? 0 : CLOSE_WAIT))
      closing.catch(() => {})
      let late
      const limit = new Promise((resolve) => {
        late = setTimeout(resolve, CLOSE_LIMIT, true)
      })
      const gave = await Promise.race([closing.then(() => false), limit])
      clearTimeout(late)
      if (!gave) return
      // Прощание с соседями затянулось. Данным оно не нужно: рвём соединения, новых не берём, остальное сеть
      // доделает сама, а базу можно закрывать. Иначе окно ждало бы, а при выходе Rust снял бы ядро на полпути
      swarm.removeAllListeners('connection')
      swarm.on('connection', (conn) => conn.destroy())
      for (const conn of swarm.connections) conn.destroy()
    }
  }
}

module.exports = { watchNetwork }
