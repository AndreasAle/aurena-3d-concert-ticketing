import { CATEGORIES } from '../../data/categories'
import { SECTIONS } from '../../data/inventory'
import { director } from '../../engines/director'
import { useApp } from '../../store/useApp'
import { fmt, useSectionStats } from '../../utils/stats'

/** Bottom-left: current section information + contextual back navigation. */
export function SectionPanel() {
  const cam = useApp((s) => s.cam)
  const sectionId = useApp((s) => s.sectionId)
  const hover = useApp((s) => s.hoverSectionId)
  const stats = useSectionStats()
  const seen = useApp((s) => s.introSeen)
  if (!seen || cam === 'INTRO' || cam === 'SEAT_PREVIEW' || cam === 'SEAT_TRANSITION') return null
  const id = sectionId ?? hover
  const st = id ? stats.get(id) : null
  const cat = st ? CATEGORIES[st.section.category] : null
  const back = cam !== 'ARENA_OVERVIEW'
  return (
    <aside className="panel fade-in pointer-events-auto absolute bottom-[116px] left-3 z-20 w-[min(340px,calc(100vw-24px))] p-3 sm:p-4 sm:bottom-7 sm:left-7" aria-label="Section information">
      {back && (
        <button type="button" className="label mb-3 flex items-center gap-2 hover:text-white" onClick={() => director.back()}>
          <span aria-hidden>←</span> {cam === 'RETURN_TO_OVERVIEW' ? 'Arena overview' : 'Back to arena'}
        </button>
      )}
      {st && cat ? (
        <>
          <div className="label">Section</div>
          <div className="mt-1 flex items-end justify-between">
            <div className="display text-[44px] text-white">{st.section.id}</div>
            <div className="mb-1 flex items-center gap-2 text-xs tracking-[0.14em] uppercase" style={{ color: cat.color }}>
              <span className="inline-block h-2.5 w-2.5 rotate-45" style={{ background: cat.color }} aria-hidden />{cat.label}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-sm">
            <div><div className="label">Available</div><div className="mt-1 text-white">{st.available} <span className="text-silver/50">/ {st.total}</span></div></div>
            <div><div className="label">From</div><div className="mt-1 text-white">{fmt(st.from)}</div></div>
          </div>
          <p className="mt-3 hidden text-xs leading-relaxed text-silver/60 sm:block">{cat.blurb}</p>
        </>
      ) : (
        <>
          <div className="label">Arena overview</div>
          <p className="mt-2 hidden text-sm leading-relaxed text-silver/80 sm:block">Drag to orbit · scroll to zoom. Hover a block to inspect it, click to fly in.</p>
        </>
      )}
      <label className="mt-3 hidden sm:block">
        <span className="label">Jump to section</span>
        <select className="mt-1 w-full border border-white/20 bg-midnight/80 p-2 text-sm text-white" value={sectionId ?? ''} onChange={(e) => e.target.value && director.goSection(e.target.value)}>
          <option value="">Select…</option>
          {SECTIONS.map((s) => <option key={s.id} value={s.id}>{s.name} — {CATEGORIES[s.category].label}</option>)}
        </select>
      </label>
    </aside>
  )
}
