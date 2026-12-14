import { EVENT } from '../../data/categories'
import { useApp } from '../../store/useApp'
import { director } from '../../engines/director'
import { SEATS } from '../../data/inventory'
import { useSectionStats } from '../../utils/stats'

export function Intro() {
  const cam = useApp((s) => s.cam)
  const seen = useApp((s) => s.introSeen)
  const setSeen = useApp((s) => s.setIntroSeen)
  const stats = useSectionStats()
  if (seen) return null
  let avail = 0
  stats.forEach((s) => (avail += s.available))
  const intro = cam === 'INTRO'
  return (
    <section className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-end bg-gradient-to-t from-midnight/85 via-midnight/10 to-transparent px-5 pb-8 sm:px-10 sm:pb-12" aria-label="Event introduction">
      <div className="fade-in max-w-3xl">
        <p className="label mb-3">{EVENT.tagline}</p>
        <h1 className="display text-[clamp(52px,11vw,150px)] text-white">{EVENT.name}</h1>
        <p className="mt-2 text-[clamp(14px,2vw,20px)] font-light tracking-[0.3em] text-lavender uppercase">{EVENT.subtitle}</p>
        <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 text-sm">
          <div><dt className="label">Date</dt><dd className="mt-1 text-white">{EVENT.dateLabel}</dd></div>
          <div><dt className="label">Time</dt><dd className="mt-1 text-white">{EVENT.timeLabel}</dd></div>
          <div><dt className="label">Venue</dt><dd className="mt-1 text-white">{EVENT.venue}</dd></div>
          <div><dt className="label">Availability</dt><dd className="mt-1 text-gold">{avail.toLocaleString('en-US')} of {SEATS.length.toLocaleString('en-US')} seats</dd></div>
        </dl>
        <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary min-h-12 px-8" onClick={() => { if (intro) director.skipIntro(); setSeen() }}>Explore Arena</button>
          {intro && <button type="button" className="btn" onClick={() => director.skipIntro()}>Skip intro</button>}
          <span className="label hidden sm:inline">Demo · fictional event · simulated purchases</span>
        </div>
      </div>
    </section>
  )
}
