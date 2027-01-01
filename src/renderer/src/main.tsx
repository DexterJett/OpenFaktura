import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { CelebrationEffect } from './components/CelebrationEffect'
import { ToastProvider } from './components/ToastProvider'
import { applyThemeClass, readEffectsEnabled, readStoredTheme } from './lib/preferences'
import { ThemeProvider } from './theme/ThemeProvider'
import './index.css'

applyThemeClass(readStoredTheme())
document.documentElement.dataset.effects = readEffectsEnabled() ? 'on' : 'off'

const root = document.getElementById('root')
if (!root) {
  throw new Error('Root-Element wurde nicht gefunden.')
}

createRoot(root).render(
  <StrictMode>
    <ThemeProvider>
      <HashRouter>
        <ToastProvider>
          <CelebrationEffect />
          <App />
        </ToastProvider>
      </HashRouter>
    </ThemeProvider>
  </StrictMode>
)
