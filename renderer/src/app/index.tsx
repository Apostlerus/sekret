import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applySkin, currentSkin } from '@/shared/ui'
import { App } from './App'

// Скин ставим до первой отрисовки, чтобы окно не мигнуло скином по умолчанию
applySkin(currentSkin())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
