// Витрина UI kit: обычный браузер, вместо ядра — образец (shared/api/sample.ts).
// Адрес: kit.html — компоненты; kit.html?app — само окно на образце; &skin=… — сразу нужный скин; &lang=en — английский
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { KitPage } from '@/pages/ui-kit'
import { setBackend } from '@/shared/api'
import { sampleBackend } from '@/shared/api/sample'
import { setLang } from '@/shared/i18n'
import { applySkin, currentSkin, saveSkin, setToday, SKINS, type SkinId } from '@/shared/ui'
import { App } from './App'

const params = new URLSearchParams(location.search)
setBackend(sampleBackend(params.has('noupdate') ? { state: 'none', current: '0.0.4' } : undefined))

setLang(params.get('lang') === 'en' ? 'en' : 'ru')

// Другой день для новогоднего украшения: &today=2026-12-31
const day = params.get('today')
if (day) setToday(new Date(day + 'T12:00'))

const skin = params.get('skin')
if (SKINS.some((k) => k.id === skin)) saveSkin(skin as SkinId)
else applySkin(currentSkin())

createRoot(document.getElementById('root')!).render(<StrictMode>{params.has('app') ? <App /> : <KitPage />}</StrictMode>)
