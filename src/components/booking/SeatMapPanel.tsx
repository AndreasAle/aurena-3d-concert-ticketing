import { useMemo, useState } from 'react'
import { CATEGORIES } from '../../data/categories'
import { SEATS, SECTIONS, getSection } from '../../data/inventory'
import { resolveStatus } from '../../engines/booking'
import { matchesFilter } from '../../engines/seatSelection'
import { director } from '../../engines/director'
import { useApp } from '../../store/useApp'
import { fmt, useSectionStats } from '../../utils/stats'
import { Drawer } from './Drawer'

const GLYPH = { available: '●', hovered: '●', selected: '◆', sold: '✕', reserved: '—', held: '○' } as const

/** WebGL-free alternative: plan map + accessible seat grid built from the same seat records. */
export function SeatMapPanel() {
  const stats = useSectionStats()
  const active = useApp((s) => s.sectionId)
  const [sel, setSel] = useState<string>(active ?? '104')
  const picked = useApp((s) => s.picked)
  const holds = useApp((s) => s.holds)
  const orders = useApp((s) => s.orders)
  const filters = useApp((s) => s.filters)
  const togglePick = useApp((s) => s.togglePick)
  const addPicked = useApp((s) => s.addPickedToCart)
  const setPanel = useApp((s) => s.setPanel)
  const toast = useApp((s) => s.toast)
  const sec = getSection(sel)!
  const rows = useMemo(() => {
    const m = new Map<number, typeof SEATS>()
    for (let i = sec.seatStart; i < sec.seatEnd; i++) { const s = SEATS[i]; (m.get(s.row) ?? m.set(s.row, []).get(s.row)!).push(s) }
    return [...m.entries()]
  }, [sec])
  const ctx = { picked: new Set(picked), cart: new Set(Object.keys(holds)), purchased: new Set(orders.flatMap((o) => o.seatIds)) }
  const st = stats.get(sel)!
  return (
    <Drawer title="Seat map · 2D" wide>
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <div>
          <svg viewBox="-70 -90 140 180" className="w-full border border-white/10 bg-midnight/60" role="group" aria-label="Plan view of the arena">
            <rect x="-17" y="-47" width="34" height="14" fill="#8B5CF6" opacity=".55" /><text x="0" y="-38" textAnchor="middle" fontSize="4" fill="#fff">STAGE</text>
            {SECTIONS.map((s) => (
              <polygon key={s.id} points={s.footprint.map(([x, z]) => `${x},${z}`).join(' ')} fill={CATEGORIES[s.category].color} opacity={sel === s.id ? 1 : 0.38} stroke="#07080D" strokeWidth=".3" style={{ cursor: 'pointer' }} onClick={() => setSel(s.id)} />
            ))}
          </svg>
          <label className="mt-3 block"><span className="label">Section</span>
            <select className="mt-1 w-full border border-white/20 bg-midnight p-2 text-sm text-white" value={sel} onChange={(e) => setSel(e.target.value)}>
              {SECTIONS.map((s) => <option key={s.id} value={s.id}>{s.name} · {CATEGORIES[s.category].label} · {stats.get(s.id)!.available} free</option>)}
            </select>
          </label>
          <div className="mt-3 text-xs text-silver/70">Section {sel}: {st.available} of {st.total} available from {fmt(st.from)}</div>
          <div className="mt-3 grid grid-cols-2 gap-1 text-[11px] text-silver/70"><span>● available</span><span>◆ selected</span><span>✕ sold</span><span>— reserved</span><span>○ held</span></div>
        </div>
        <div className="min-w-0">
          <div className="overflow-auto" role="grid" aria-label={`Seats in section ${sel}`}>
            {rows.map(([row, seats]) => (
              <div key={row} role="row" className="mb-1 flex items-center gap-1">
                <span className="label w-8 shrink-0" role="rowheader">R{row}</span>
                <div className="flex gap-1">
                  {seats.map((s) => {
                    const status = resolveStatus(s, ctx)
                    const ok = matchesFilter(s, filters)
                    const disabled = !(status === 'available' || status === 'selected') || !ok
                    return (
                      <button
                        key={s.id} type="button" role="gridcell" disabled={disabled}
                        aria-label={`Row ${row}, seat ${s.number}, ${status}, ${fmt(s.price)}${s.accessible ? ', accessible' : ''}`} aria-pressed={status === 'selected'}
                        onClick={() => { if (holds[s.id]) return toast('Already in your cart'); togglePick(s.id) }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center border text-[11px] disabled:opacity-40"
                        style={{ borderColor: status === 'selected' ? '#FFD27A' : CATEGORIES[s.category].color + '66', color: status === 'selected' ? '#FFD27A' : CATEGORIES[s.category].color, background: status === 'selected' ? 'rgba(255,210,122,.15)' : 'transparent' }}
                        title={`Seat ${s.number}`}
                      >{s.accessible && status === 'available' ? '♿' : GLYPH[status]}</button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={() => { setPanel('none'); director.goSection(sel) }}>Open in 3D</button>
            <button type="button" className="btn" disabled={!picked.length} onClick={() => { setPanel('none'); director.goSeat(picked[picked.length - 1]) }}>Preview in 3D</button>
            <button type="button" className="btn btn-gold" disabled={!picked.length} onClick={() => { if (addPicked()) setPanel('cart') }}>Add {picked.length || ''} ticket{picked.length === 1 ? '' : 's'}</button>
          </div>
        </div>
      </div>
    </Drawer>
  )
}
