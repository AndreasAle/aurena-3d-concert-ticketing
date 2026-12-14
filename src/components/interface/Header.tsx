import { EVENT } from '../../data/categories'
import { useApp } from '../../store/useApp'
import { director } from '../../engines/director'

export function Header() {
  const holds = useApp((s) => Object.keys(s.holds).length)
  const orders = useApp((s) => s.orders.length)
  const setPanel = useApp((s) => s.setPanel)
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-4 safe-t sm:px-7">
      <button type="button" onClick={() => director.goOverview()} className="pointer-events-auto text-left" aria-label="AURENA — back to arena overview">
        <div className="text-[18px] font-extrabold tracking-[0.42em] text-white sm:text-[20px]">AURENA</div>
        <div className="label mt-1 hidden sm:block">{EVENT.name} · {EVENT.dateLabel} · {EVENT.venue}</div>
        <div className="label mt-1 sm:hidden">{EVENT.name} · {EVENT.dateLabel}</div>
      </button>
      <nav className="pointer-events-auto flex items-center gap-2" aria-label="Account">
        <button type="button" className="btn" onClick={() => setPanel('tickets')}>
          <span className="hidden sm:inline">My Tickets</span><span className="sm:hidden">Tickets</span>
          {orders > 0 && <span className="rounded-full bg-gold px-1.5 text-[10px] font-bold text-midnight">{orders}</span>}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setPanel('cart')} aria-label={`Open cart, ${holds} seats held`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z" /><path d="M13 7v12" strokeDasharray="2 2" /></svg>
          <span>{holds}</span>
        </button>
      </nav>
    </header>
  )
}
