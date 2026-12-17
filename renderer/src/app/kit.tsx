// Витрина UI kit: обычный браузер, вместо ядра — образец (shared/api/sample.ts).
// Адрес: kit.html — компоненты; kit.html?app — само окно на образце; &skin=… — сразу нужный скин
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { KitPage } from '@/pages/ui-kit'
import { setBackend } from '@/shared/api'
import { sampleBackend } from '@/shared/api/sample'
import { applySkin, currentSkin, saveSkin, SKINS, type SkinId } from '@/shared/ui'
import { App } from './App'

const params = new URLSearchParams(location.search)
const skin = params.get('skin')
if (SKINS.some((k) => k.id === skin)) saveSkin(skin as SkinId)
else applySkin(currentSkin())

setBackend(sampleBackend(params.has('noupdate') ? { state: 'none', current: '0.0.4' } : undefined))

createRoot(document.getElementById('root')!).render(<StrictMode>{params.has('app') ? <App /> : <KitPage />}</StrictMode>)
