import { CATEGORIES, CATEGORY_ORDER } from '../../data/categories'
import { SEATS } from '../../data/inventory'
import { matchesFilter } from '../../engines/seatSelection'
import { useApp, type Quality } from '../../store/useApp'
import { QUALITY, detectQuality } from '../../utils/quality'
import { Drawer } from '../booking/Drawer'

export function Filters() {
  const f = useApp((s) => s.filters)
  const set = useApp((s) => s.setFilters)
  const setPanel = useApp((s) => s.setPanel)
  const orders = useApp((s) => s.orders)
  const mine = new Set(orders.flatMap((o) => o.seatIds))
  const matching = SEATS.filter((s) => s.baseStatus === 'available' && !mine.has(s.id) && matchesFilter(s, f)).length
  const toggleCat = (c: (typeof CATEGORY_ORDER)[number]) => set({ categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] })
  return (
    <Drawer title="Filters">
      <fieldset><legend className="label mb-2">Ticket category</legend>
        <div className="flex flex-wrap gap-2">{CATEGORY_ORDER.map((c) => <button key={c} type="button" className="chip" aria-pressed={f.categories.includes(c)} onClick={() => toggleCat(c)}><i className="inline-block h-2 w-2 rotate-45" style={{ background: CATEGORIES[c].color }} />{CATEGORIES[c].label}</button>)}</div>
      </fieldset>
      <label className="mt-6 block"><span className="label">Max price per ticket · ${f.maxPrice}</span>
        <input type="range" min={49} max={249} step={10} value={f.maxPrice} onChange={(e) => set({ maxPrice: Number(e.target.value) })} className="mt-2 w-full" />
      </label>
      <div className="mt-6 space-y-3 text-sm">
        <label className="flex items-center gap-3"><input type="checkbox" checked={f.onlyAvailable} onChange={(e) => set({ onlyAvailable: e.target.checked })} className="h-4 w-4 accent-violet" /> Show available seats only (hides sold seats in 3D)</label>
        <label className="flex items-center gap-3"><input type="checkbox" checked={f.accessibleOnly} onChange={(e) => set({ accessibleOnly: e.target.checked })} className="h-4 w-4 accent-violet" /> Accessible seating only ♿</label>
      </div>
      <div className="mt-6 border border-white/10 p-3 text-sm">{matching.toLocaleString()} matching seats available</div>
      <div className="mt-4 flex gap-2"><button type="button" className="btn" onClick={() => set({ categories: [], maxPrice: 249, onlyAvailable: false, accessibleOnly: false })}>Reset</button><button type="button" className="btn btn-primary" onClick={() => setPanel('none')}>Done</button></div>
    </Drawer>
  )
}

export function Settings() {
  const quality = useApp((s) => s.quality)
  const auto = useApp((s) => s.qualityAuto)
  const setQuality = useApp((s) => s.setQuality)
  const reduced = useApp((s) => s.reducedEffects)
  const setReduced = useApp((s) => s.setReducedEffects)
  const dev = detectQuality()
  const opts: { id: Quality | 'auto'; label: string }[] = [{ id: 'auto', label: 'Auto' }, { id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }]
  return (
    <Drawer title="Graphics">
      <div className="label mb-2">Quality preset</div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Quality preset">
        {opts.map((o) => <button key={o.id} type="button" className="chip" aria-pressed={o.id === 'auto' ? auto : !auto && quality === o.id} onClick={() => (o.id === 'auto' ? setQuality(dev.quality, true) : setQuality(o.id, false))}>{o.label}</button>)}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-silver/65">Active: <b className="text-white">{QUALITY[quality].label}</b> · pixel ratio ≤ {QUALITY[quality].dpr[1]} · bloom {QUALITY[quality].bloom ? 'on' : 'off'} · ambient occlusion {QUALITY[quality].ao ? 'on' : 'off'} · beams {QUALITY[quality].beams ? 'on' : 'off'}.</p>
      <p className="mt-2 text-xs text-silver/50">Detected: {dev.reason} ({dev.renderer}). Auto may step the preset down if frame times degrade.</p>
      <label className="mt-6 flex items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 accent-violet" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> Reduced effects &amp; motion (calmer lighting, instant camera moves)</label>
      <p className="mt-2 text-xs text-silver/50">Your system's “reduce motion” preference is respected automatically.</p>
      <p className="mt-8 text-[11px] text-silver/40">Designed &amp; Developed by Andreas</p>
    </Drawer>
  )
}
