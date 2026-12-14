import { lazy, Suspense, useEffect } from 'react'
import { Header } from './components/interface/Header'
import { Intro } from './components/interface/Intro'
import { SectionPanel } from './components/interface/SectionPanel'
import { Controls } from './components/interface/Controls'
import { SeatTray } from './components/interface/SeatTray'
import { PreviewPanel } from './components/interface/PreviewPanel'
import { Legend, MiniMap, Toasts, Tooltip } from './components/interface/Overlays'
import { Filters, Settings } from './components/interface/FiltersSettings'
import { Cart } from './components/booking/Cart'
import { Checkout } from './components/booking/Checkout'
import { SeatMapPanel } from './components/booking/SeatMapPanel'
import { MyTickets, TicketView } from './components/tickets/TicketView'
import { useApp } from './store/useApp'
import { director } from './engines/director'
import { detectQuality } from './utils/quality'
import { EVENT } from './data/categories'

const Scene = lazy(() => import('./components/arena/Scene').then((m) => ({ default: m.Scene })))

function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

export function App() {
  const panel = useApp((s) => s.panel)
  const setPanel = useApp((s) => s.setPanel)
  const seen = useApp((s) => s.introSeen)
  const cam = useApp((s) => s.cam)

  useEffect(() => {
    const st = useApp.getState()
    if (st.qualityAuto) st.setQuality(detectQuality().quality, true)
    const t = setInterval(() => useApp.getState().sweep(), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return
      if (e.key === 'Escape') {
        if (useApp.getState().panel !== 'none') setPanel('none')
        else director.back()
      } else if (e.key === 'r' || e.key === 'R') director.resetView()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [setPanel])

  const gl = webglOk()
  return (
    <main className="relative h-full w-full overflow-hidden bg-midnight" data-cam={cam} data-intro-seen={seen}>
      {gl ? (
        <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-xs tracking-[0.4em] text-lavender">LOADING ARENA…</div>}>
          <Scene />
        </Suspense>
      ) : (
        <div className="absolute inset-0 grid place-items-center p-8 text-center"><div><h1 className="display text-5xl text-white">{EVENT.name}</h1><p className="mt-4 text-sm text-silver/70">WebGL is unavailable in this browser. Use the 2D seat map to browse and book demo tickets.</p><button type="button" className="btn btn-primary mt-6" onClick={() => setPanel('map')}>Open seat map</button></div></div>
      )}
      <Header />
      <Legend />
      <MiniMap />
      <Intro />
      <SectionPanel />
      <SeatTray />
      <Controls />
      <PreviewPanel />
      <Tooltip />
      <Toasts />
      {panel === 'cart' && <Cart />}
      {panel === 'checkout' && <Checkout />}
      {panel === 'ticket' && <TicketView />}
      {panel === 'tickets' && <MyTickets />}
      {panel === 'map' && <SeatMapPanel />}
      {panel === 'filters' && <Filters />}
      {panel === 'settings' && <Settings />}

    </main>
  )
}
