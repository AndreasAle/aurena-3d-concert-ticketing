import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES } from '../../data/categories'
import { getSeat } from '../../data/inventory'
import { computeTotals } from '../../engines/booking'
import { director } from '../../engines/director'
import { useApp } from '../../store/useApp'
import { fmt } from '../../utils/stats'
import { Drawer } from './Drawer'

export function useCountdown(expiry: number | undefined) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  if (!expiry) return ''
  const s = Math.max(0, Math.round((expiry - now) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function Cart() {
  const holds = useApp((s) => s.holds)
  const remove = useApp((s) => s.removeFromCart)
  const setPanel = useApp((s) => s.setPanel)
  const seats = useMemo(() => Object.keys(holds).map((id) => getSeat(id)!).filter(Boolean), [holds])
  const totals = computeTotals(seats)
  const soonest = Math.min(...Object.values(holds), Infinity)
  const clock = useCountdown(Number.isFinite(soonest) ? soonest : undefined)
  return (
    <Drawer title="Your tickets">
      {seats.length === 0 ? (
        <div className="py-10 text-center text-sm text-silver/70">
          <p>No seats held yet.</p>
          <p className="mt-2 text-xs">Fly into a section, pick seats and choose “Add Ticket”.</p>
          <button type="button" className="btn mt-6" onClick={() => setPanel('none')}>Keep exploring</button>
        </div>
      ) : (
        <>
          <div className="border border-gold/40 bg-gold/10 p-3 text-xs text-gold" role="timer" aria-live="off">
            Seats held for <b className="text-sm">{clock}</b> · 5-minute demo hold
          </div>
          <ul className="mt-4 space-y-2">
            {seats.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 border border-white/10 p-3">
                <div>
                  <div className="text-sm text-white">Section {s.sectionId} · Row {s.row} · Seat {s.number}</div>
                  <div className="mt-0.5 text-[11px] tracking-wider uppercase" style={{ color: CATEGORIES[s.category].color }}>{CATEGORIES[s.category].label}</div>
                  <button type="button" className="label mt-1 underline-offset-2 hover:text-white hover:underline" onClick={() => { setPanel('none'); director.goSeat(s.id) }}>Preview view</button>
                </div>
                <div className="flex items-center gap-3"><span className="text-white">{fmt(s.price)}</span><button type="button" className="chip" onClick={() => remove(s.id)} aria-label={`Remove ${s.id}`}>✕</button></div>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-white/10 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-silver/70">Tickets × {totals.quantity}</dt><dd>{fmt(totals.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-silver/70">Service fee (8%)</dt><dd>{fmt(totals.fee)}</dd></div>
            <div className="flex justify-between text-lg font-bold text-white"><dt>Total</dt><dd>{fmt(totals.total)}</dd></div>
          </dl>
          <button type="button" className="btn btn-primary mt-5 min-h-12 w-full" onClick={() => setPanel('checkout')}>Checkout</button>
          <p className="mt-4 text-[11px] leading-relaxed text-silver/55">Portfolio demo: holds live in this browser only (localStorage) and do not guarantee availability across multiple users. No real payments are processed.</p>
        </>
      )}
    </Drawer>
  )
}
