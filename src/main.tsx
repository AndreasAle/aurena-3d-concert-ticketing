import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './App'
import { director } from './engines/director'
import { useApp } from './store/useApp'
import * as inventory from './data/inventory'

// Debug/test hooks (read-only intent): used by the Playwright suite.
;(window as unknown as Record<string, unknown>).__director = director
;(window as unknown as Record<string, unknown>).__store = useApp
;(window as unknown as Record<string, unknown>).__inventory = inventory

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
