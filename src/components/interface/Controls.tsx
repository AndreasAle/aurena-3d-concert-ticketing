import { useEffect, useState } from 'react'
import { director } from '../../engines/director'
import { useApp } from '../../store/useApp'
import { getSeat } from '../../data/inventory'

const Icon = ({ d }: { d: string }) => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>

/** Bottom-right: camera controls and contextual actions. */
export function Controls() {
  const cam = useApp((s) => s.cam)
  const setPanel = useApp((s) => s.setPanel)
  const seen = useApp((s) => s.introSeen)
  const picked = useApp((s) => s.picked)
  const addPicked = useApp((s) => s.addPickedToCart)
  const toast = useApp((s) => s.toast)
  const [fs, setFs] = useState(false)
  useEffect(() => {
    const f = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  if (!seen || cam === 'INTRO' || cam === 'SEAT_PREVIEW' || cam === 'SEAT_TRANSITION') return null
  const toggleFs = () => {
    if (!document.documentElement.requestFullscreen) return toast('Fullscreen is not supported in this browser')
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => toast('Fullscreen was blocked'))
  }
  const busy = cam.includes('TRANSITION') || cam.startsWith('RETURN')
  const lastPicked = picked.length ? getSeat(picked[picked.length - 1]) : null
  return (
    <div className="pointer-events-none absolute right-3 bottom-3 z-20 flex max-w-[calc(100vw-24px)] flex-col items-end gap-2 safe-b sm:right-7 sm:bottom-7">
      <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
        {cam === 'SECTION_VIEW' && (
          <>
            <button type="button" className="btn" disabled={!lastPicked || busy} onClick={() => lastPicked && director.goSeat(lastPicked.id)}>
              <Icon d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" /> Preview View
            </button>
            <button type="button" className="btn btn-gold" disabled={!picked.length} onClick={() => { if (addPicked()) setPanel('cart') }}>
              Add Ticket{picked.length > 1 ? `s (${picked.length})` : ''}
            </button>
          </>
        )}
      </div>
      <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" onClick={() => setPanel('map')}><Icon d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" /><span className="hidden sm:inline">Seat map</span></button>
        <button type="button" className="btn" onClick={() => setPanel('filters')}><Icon d="M3 5h18l-7 8v6l-4-2v-4z" /><span className="hidden sm:inline">Filters</span></button>
        <button type="button" className="btn" onClick={() => director.resetView()}><Icon d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5" /><span className="hidden sm:inline">Reset</span></button>
        <button type="button" className="btn" onClick={toggleFs} aria-pressed={fs}><Icon d={fs ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} /><span className="hidden sm:inline">{fs ? 'Exit' : 'Fullscreen'}</span></button>
        <button type="button" className="btn" onClick={() => setPanel('settings')} aria-label="Graphics settings"><Icon d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" /></button>
      </div>
    </div>
  )
}
