import { useMemo } from 'react'
import { CATEGORIES } from '../../data/categories'
import { SEATS, getSeat } from '../../data/inventory'
import { director } from '../../engines/director'
import { useApp, isSeatFree } from '../../store/useApp'
import { fmt } from '../../utils/stats'

/** Seat-preview HUD: facts derived from the seat's real 3D coordinates. */
export function PreviewPanel() {
  const cam = useApp((s) => s.cam)
  const id = useApp((s) => s.previewSeatId)
  const orders = useApp((s) => s.orders)
  const holds = useApp((s) => s.holds)
  const addSeats = useApp((s) => s.addSeatsToCart)
  const setPanel = useApp((s) => s.setPanel)
  const toast = useApp((s) => s.toast)
  const seat = id ? getSeat(id) : null
  const neighbours = useMemo(() => {
    if (!seat) return { prev: null, next: null }
    const row = SEATS.filter((s) => s.sectionId === seat.sectionId && s.row === seat.row)
    const free = (s: typeof seat) => isSeatFree(s.id, { orders })
    const left = row.filter((s) => s.number < seat.number && free(s)).pop() ?? null
    const right = row.find((s) => s.number > seat.number && free(s)) ?? null
    return { prev: left, next: right }
  }, [seat, orders])
  if (!seat || (cam !== 'SEAT_PREVIEW' && cam !== 'SEAT_TRANSITION')) return null
  const cat = CATEGORIES[seat.category]
  const inCart = !!holds[seat.id]
  const free = isSeatFree(seat.id, { orders })
  const arrived = cam === 'SEAT_PREVIEW'
  return (
    <>
      <aside className="panel fade-in pointer-events-auto absolute bottom-3 left-3 z-20 w-[min(360px,calc(100vw-24px))] p-4 safe-b sm:bottom-7 sm:left-7" aria-label="Seat preview">
        <button type="button" className="label mb-3 flex items-center gap-2 hover:text-white" onClick={() => director.back()}><span aria-hidden>←</span> Back to section {seat.sectionId}</button>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="label">Section {seat.sectionId}</div>
            <div className="display mt-1 text-[26px] text-white">Row {seat.row} · Seat {seat.number}</div>
          </div>
          <div className="text-right text-xs uppercase tracking-[0.14em]" style={{ color: cat.color }}>{cat.label}<div className="mt-1 text-lg text-white normal-case tracking-normal">{fmt(seat.price)}</div></div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-sm">
          <div><dt className="label">Distance to stage</dt><dd className="mt-1 text-white">≈ {Math.round(seat.distanceToStage)} m</dd></div>
          <div><dt className="label">View type</dt><dd className="mt-1 text-white">{seat.viewType}</dd></div>
          <div><dt className="label">Eye height</dt><dd className="mt-1 text-white">{seat.eye[1].toFixed(1)} m above arena floor</dd></div>
          <div><dt className="label">Off-axis</dt><dd className="mt-1 text-white">{Math.round(seat.offAxisDeg)}°{seat.accessible ? ' · ♿' : ''}</dd></div>
        </dl>
        <p className="mt-3 text-[11px] leading-relaxed text-silver/55">Virtual visualization of a fictional venue. Distances are measured from this seat's 3D position to the stage front edge; sightlines are illustrative, not a guarantee.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" className="btn" onClick={() => director.resetView()}>Reset to stage</button>
          <div className="flex gap-2">
            <button type="button" className="btn flex-1 px-0" disabled={!neighbours.prev || !arrived} onClick={() => neighbours.prev && director.goSeat(neighbours.prev.id)} aria-label="Compare seat to the left">◀</button>
            <button type="button" className="btn flex-1 px-0" disabled={!neighbours.next || !arrived} onClick={() => neighbours.next && director.goSeat(neighbours.next.id)} aria-label="Compare seat to the right">▶</button>
          </div>
        </div>
        <p className="label mt-3 hidden sm:block">Drag or ← → ↑ ↓ to look around</p>
      </aside>
      <div className="pointer-events-auto absolute right-3 bottom-3 z-20 safe-b sm:right-7 sm:bottom-7">
        <button
          type="button" className="btn btn-gold min-h-12 px-6" disabled={!free}
          onClick={() => {
            if (!inCart) { if (!addSeats([seat.id])) return toast('That seat is no longer available') }
            setPanel('cart')
          }}
        >{inCart ? 'In cart — review' : free ? 'Buy This Seat' : 'Unavailable'}</button>
      </div>
    </>
  )
}
