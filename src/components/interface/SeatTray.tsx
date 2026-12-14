import { useMemo } from 'react'
import { CATEGORIES } from '../../data/categories'
import { SEATS, getSeat } from '../../data/inventory'
import { suggestAdjacent } from '../../engines/booking'
import { director } from '../../engines/director'
import { useApp, isSeatFree } from '../../store/useApp'
import { fmt } from '../../utils/stats'

/** Floating summary of the seats the user has selected but not yet added to a booking. */
export function SeatTray() {
  const cam = useApp((s) => s.cam)
  const picked = useApp((s) => s.picked)
  const togglePick = useApp((s) => s.togglePick)
  const setPicked = useApp((s) => s.setPicked)
  const hover = useApp((s) => s.hoverSeatId)
  const holds = useApp((s) => s.holds)
  const orders = useApp((s) => s.orders)
  const seatsHere = useMemo(() => picked.map((id) => getSeat(id)!).filter(Boolean), [picked])
  const hovered = hover ? getSeat(hover) : null

  const suggestion = useMemo(() => {
    const last = seatsHere[seatsHere.length - 1]
    if (!last) return []
    const state = { orders }
    const rowSeats = SEATS.slice(0, 0).concat(SEATS.filter((s) => s.sectionId === last.sectionId && s.row === last.row))
    const free = (s: typeof last) => isSeatFree(s.id, state) && !holds[s.id] && !picked.includes(s.id)
    // find one free seat adjacent to the group (left or right)
    const nums = seatsHere.filter((s) => s.sectionId === last.sectionId && s.row === last.row).map((s) => s.number)
    const lo = Math.min(...nums), hi = Math.max(...nums)
    const cand = rowSeats.find((s) => s.number === hi + 1 && free(s)) ?? rowSeats.find((s) => s.number === lo - 1 && free(s))
    if (cand) return [cand]
    return suggestAdjacent(last, rowSeats, 1, free)
  }, [seatsHere, holds, orders, picked])

  if (cam !== 'SECTION_VIEW' || (!seatsHere.length && !hovered)) return null
  const total = seatsHere.reduce((a, s) => a + s.price, 0)
  const show = hovered && !picked.includes(hovered.id) ? hovered : null
  return (
    <section className="panel fade-in pointer-events-auto absolute top-[84px] right-3 z-20 w-[min(320px,calc(100vw-24px))] p-4 sm:right-7" aria-label="Selected seats" aria-live="polite">
      {seatsHere.length > 0 && (
        <>
          <div className="flex items-center justify-between"><h2 className="label">Selected seats</h2><button type="button" className="label hover:text-white" onClick={() => setPicked([])}>Clear</button></div>
          <ul className="mt-3 max-h-56 space-y-2 overflow-auto hide-scroll">
            {seatsHere.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 border border-white/10 p-2 text-sm">
                <div>
                  <div className="text-white">Sec {s.sectionId} · Row {s.row} · Seat {s.number}</div>
                  <div className="text-[11px]" style={{ color: CATEGORIES[s.category].color }}>{CATEGORIES[s.category].label} · {fmt(s.price)}{s.accessible ? ' · ♿ accessible' : ''}</div>
                </div>
                <div className="flex gap-1">
                  <button type="button" className="chip" onClick={() => director.goSeat(s.id)} aria-label={`Preview view from ${s.id}`}>View</button>
                  <button type="button" className="chip" onClick={() => togglePick(s.id)} aria-label={`Deselect ${s.id}`}>✕</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-sm"><span className="label">Subtotal</span><span className="text-white">{fmt(total)}</span></div>
          {suggestion.length > 0 && (
            <button type="button" className="btn mt-3 w-full" onClick={() => setPicked([...picked, suggestion[0].id])}>+ Add adjacent seat {suggestion[0].number} (group)</button>
          )}
        </>
      )}
      {show && (
        <div className={seatsHere.length ? 'mt-3 border-t border-white/10 pt-3 text-xs' : 'text-xs'}>
          <div className="label">Hovering</div>
          <div className="mt-1 text-white">Sec {show.sectionId} · Row {show.row} · Seat {show.number} — {fmt(show.price)}</div>
        </div>
      )}
    </section>
  )
}
