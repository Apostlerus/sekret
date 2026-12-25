import { api } from '@/shared/api'
import { msg } from '@/shared/i18n'

// Скины, как в Winamp: каждый меняет не только цвета, но и шрифт, углы, рамки, тени и фон.
// Скин выбирает признак data-skin у корня страницы; значения токенов — в skins.css.
// Выбор запоминается на этом устройстве, в хранилище страницы; в ядро и на другие устройства не попадает.

export const SKINS = [
  { id: 'paper', title: msg('Бумага'), hint: msg('Светлый и простой') },
  { id: 'graphite', title: msg('Графит'), hint: msg('Тёмный и простой') },
  { id: 'forest', title: msg('Лес'), hint: msg('Спокойный зелёный') },
  { id: 'chest', title: msg('Сундук@@скин'), hint: msg('Дерево и латунь, как на значке') },
  { id: 'nord', title: msg('Север'), hint: msg('Холодный сине-серый') },
  { id: 'retro', title: msg('Ретро'), hint: msg('Объёмные кнопки девяностых') },
  { id: 'terminal', title: msg('Терминал'), hint: msg('Зелёный фосфор на чёрном') },
  { id: 'player', title: msg('Плеер'), hint: msg('Металл и жидкокристаллический экран') },
  { id: 'synthwave', title: msg('Синтвейв'), hint: msg('Неоновый закат') },
  { id: 'cyberpunk', title: msg('Киберпанк'), hint: msg('Жёлтый неон, срезанные углы') },
  { id: 'wood', title: msg('Орех и латунь'), hint: msg('Тёмное дерево, кремовая бумага и латунные кнопки') },
  { id: 'metal', title: msg('Стальной сейф'), hint: msg('Светлая сталь и синие акценты') },
  { id: 'stone', title: msg('Гранит'), hint: msg('Тёмный камень с лавандовыми акцентами') },
  { id: 'gold', title: msg('Золото и эмаль'), hint: msg('Чёрная эмаль и тёплое золото') }
] as const

export type SkinId = (typeof SKINS)[number]['id']

const KEY = 'sekret.skin'
export const DEFAULT_SKIN: SkinId = 'paper'

const isSkin = (value: unknown): value is SkinId => SKINS.some((s) => s.id === value)

export function currentSkin(): SkinId {
  try {
    const value = localStorage.getItem(KEY)
    return isSkin(value) ? value : DEFAULT_SKIN
  } catch {
    return DEFAULT_SKIN
  }
}

// Цвет скина как #rrggbb. Сборка сокращает запись (#fff, navy), а холст отдаёт любой цвет в одном виде
function token(name: string): string {
  const canvas = document.createElement('canvas').getContext('2d')
  if (!canvas) return ''
  canvas.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return String(canvas.fillStyle)
}

// Ровный цвет под формой входа: им залито окно, пока страница не загрузилась. Полупрозрачное ложится на фон,
// а градиент холст не примет, и останется один фон
function backdrop(): string {
  const canvas = document.createElement('canvas').getContext('2d')
  if (!canvas) return ''
  for (const name of ['--color-bg', '--color-surface']) {
    canvas.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    canvas.fillRect(0, 0, 1, 1)
  }
  return '#' + [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join('')
}

export function applySkin(skin: SkinId) {
  document.documentElement.dataset.skin = skin
  void api.traySkin(skin).catch((err) => console.warn('Не удалось сменить значок в трее', err))
  void api.windowFrame(token('--color-titlebar'), token('--color-on-titlebar'), backdrop()).catch((err) => console.warn('Не удалось покрасить шапку окна', err))
}

export function saveSkin(skin: SkinId) {
  try {
    localStorage.setItem(KEY, skin)
  } catch {
    // Хранилище недоступно: скин продержится до закрытия окна
  }
  applySkin(skin)
}
