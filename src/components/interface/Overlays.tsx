import { useEffect, useRef } from 'react'
import { CATEGORIES, CATEGORY_ORDER } from '../../data/categories'
import { getSeat } from '../../data/inventory'
import { useApp } from '../../store/useApp'
import { fmt, useSectionStats } from '../../utils/stats'
import { SECTIONS } from '../../data/inventory'
import { director } from '../../engines/director'

export function Tooltip() {
  const hs = useApp((s) => s.hoverSectionId)
  const hseat = useApp((s) => s.hoverSeatId)
  const stats = useSectionStats()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const m = (e: PointerEvent) => {
      if (ref.current) ref.current.style.transform = `translate(${Math.min(e.clientX + 16, window.innerWidth - 230)}px, ${Math.min(e.clientY + 16, window.innerHeight - 110)}px)`
    }
    window.addEventListener('pointermove', m)
    return () => window.removeEventListener('pointermove', m)
  }, [])
  const st = hs ? stats.get(hs) : null
  const seat = hseat ? getSeat(hseat) : null
  if (!st && !seat) return null
  const cat = CATEGORIES[(st?.section.category ?? seat!.category)]
  return (
    <div ref={ref} className="panel pointer-events-none absolute top-0 left-0 z-40 w-[210px] p-3 text-xs" role="status">
      {st && (
        <>
          <div className="label">Section</div>
          <div className="mt-0.5 flex items-baseline justify-between"><span className="text-2xl font-extrabold text-white">{st.section.id}</span><span style={{ color: cat.color }} className="tracking-widest uppercase">{cat.label}</span></div>
          <div className="mt-2 flex justify-between text-silver/80"><span>{st.available} available</span><span>from {fmt(st.from)}</span></div>
        </>
      )}
      {seat && (
        <>
          <div className="label">Seat · available</div>
          <div className="mt-0.5 text-sm font-bold text-white">Sec {seat.sectionId} · Row {seat.row} · Seat {seat.number}</div>
          <div className="mt-1 flex justify-between" style={{ color: cat.color }}><span className="uppercase tracking-widest">{cat.label}</span><span>{fmt(seat.price)}</span></div>
        </>
      )}
    </div>
  )
}

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  return (
    <div className="pointer-events-none absolute top-20 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2" role="status" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className="panel fade-in max-w-[90vw] px-4 py-2 text-xs text-white">{t.text}</div>)}
    </div>
  )
}

export function Legend() {
  const cam = useApp((s) => s.cam)
  const seen = useApp((s) => s.introSeen)
  if (!seen || cam === 'INTRO' || cam === 'SEAT_PREVIEW' || cam === 'SEAT_TRANSITION') return null
  return (
    <div className="panel pointer-events-none absolute top-[76px] left-3 z-10 hidden flex-col gap-1.5 p-3 text-[10px] tracking-[0.14em] uppercase sm:left-7 md:flex" aria-label="Legend">
      {CATEGORY_ORDER.map((c) => (
        <div key={c} className="flex items-center justify-between gap-4"><span className="flex items-center gap-2"><i className="inline-block h-2.5 w-2.5 rotate-45" style={{ background: CATEGORIES[c].color }} />{CATEGORIES[c].label}</span><span className="text-white">{fmt(CATEGORIES[c].price)}</span></div>
      ))}
      <div className="mt-1 border-t border-white/10 pt-2 text-[9px] tracking-[0.18em] text-silver/45 normal-case">Designed &amp; Developed by Andreas</div>
      {cam === 'SECTION_VIEW' && (
        <div className="mt-1 space-y-1 border-t border-white/10 pt-2 text-silver/70">
          <div>● available</div><div>✕ sold</div><div>— reserved</div><div>○ held by others</div><div className="text-gold">◆ selected</div>
        </div>
      )}
    </div>
  )
}

/** Compact 2D plan map of the same section records. */
export function MiniMap() {
  const cam = useApp((s) => s.cam)
  const active = useApp((s) => s.sectionId)
  const hover = useApp((s) => s.hoverSectionId)
  const seen = useApp((s) => s.introSeen)
  if (!seen || cam === 'INTRO' || cam === 'SEAT_PREVIEW' || cam === 'SEAT_TRANSITION') return null
  return (
    <svg viewBox="-70 -90 140 180" className="panel pointer-events-auto absolute top-[76px] right-3 z-10 hidden h-[176px] w-[136px] p-1 sm:right-7 lg:block" role="group" aria-label="Compact seat map — choose a section">
      <rect x="-17" y="-47" width="34" height="14" fill="#8B5CF6" opacity=".5" />
      {SECTIONS.map((s) => (
        <polygon
          key={s.id}
          points={s.footprint.map(([x, z]) => `${x},${z}`).join(' ')}
          fill={CATEGORIES[s.category].color}
          opacity={active === s.id ? 1 : hover === s.id ? 0.85 : 0.4}
          stroke="#07080D" strokeWidth="0.3"
          style={{ cursor: 'pointer' }}
          tabIndex={0} role="button" aria-label={`Section ${s.id}`}
          onClick={() => director.goSection(s.id)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') director.goSection(s.id) }}
          onPointerEnter={() => useApp.getState().setHoverSection(s.id)}
          onPointerLeave={() => useApp.getState().setHoverSection(null)}
        />
      ))}
    </svg>
  )
}
