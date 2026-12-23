import { api } from '@/shared/api'

// Скины, как в Winamp: каждый меняет не только цвета, но и шрифт, углы, рамки, тени и фон.
// Скин выбирает признак data-skin у корня страницы; значения токенов — в skins.css.
// Выбор запоминается на этом устройстве, в хранилище страницы; в ядро и на другие устройства не попадает.

export const SKINS = [
  { id: 'paper', title: 'Бумага', hint: 'Светлый и простой' },
  { id: 'graphite', title: 'Графит', hint: 'Тёмный и простой' },
  { id: 'forest', title: 'Лес', hint: 'Спокойный зелёный' },
  { id: 'chest', title: 'Сундук', hint: 'Дерево и латунь, как на значке' },
  { id: 'nord', title: 'Север', hint: 'Холодный сине-серый' },
  { id: 'retro', title: 'Ретро', hint: 'Объёмные кнопки девяностых' },
  { id: 'terminal', title: 'Терминал', hint: 'Зелёный фосфор на чёрном' },
  { id: 'player', title: 'Плеер', hint: 'Металл и жидкокристаллический экран' },
  { id: 'synthwave', title: 'Синтвейв', hint: 'Неоновый закат' },
  { id: 'cyberpunk', title: 'Киберпанк', hint: 'Жёлтый неон, срезанные углы' },
  { id: 'wood', title: 'Орех и латунь', hint: 'Тёмное дерево, кремовая бумага и латунные кнопки' },
  { id: 'metal', title: 'Стальной сейф', hint: 'Светлая сталь и синие акценты' },
  { id: 'stone', title: 'Гранит', hint: 'Тёмный камень с лавандовыми акцентами' },
  { id: 'gold', title: 'Золото и эмаль', hint: 'Чёрная эмаль и тёплое золото' }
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

export function applySkin(skin: SkinId) {
  document.documentElement.dataset.skin = skin
  void api.traySkin(skin).catch((err) => console.warn('Не удалось сменить значок в трее', err))
}

export function saveSkin(skin: SkinId) {
  try {
    localStorage.setItem(KEY, skin)
  } catch {
    // Хранилище недоступно: скин продержится до закрытия окна
  }
  applySkin(skin)
}
