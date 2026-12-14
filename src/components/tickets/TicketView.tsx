import { useEffect, useState } from 'react'
import { getSeat } from '../../data/inventory'
import { useApp } from '../../store/useApp'
import { Drawer } from '../booking/Drawer'
import { renderTicket } from './ticketRenderer'

export function TicketView() {
  const orders = useApp((s) => s.orders)
  const ref = useApp((s) => s.lastOrder)
  const setPanel = useApp((s) => s.setPanel)
  const order = orders.find((o) => o.reference === ref) ?? orders[0]
  const [idx, setIdx] = useState(0)
  const [url, setUrl] = useState('')
  const seat = order ? getSeat(order.seatIds[Math.min(idx, order.seatIds.length - 1)]) : undefined

  useEffect(() => {
    let alive = true
    if (!order || !seat) return
    void renderTicket(order, seat).then((c) => alive && setUrl(c.toDataURL('image/png')))
    return () => { alive = false }
  }, [order, seat])

  if (!order || !seat) return <Drawer title="Digital ticket"><p className="text-sm text-silver/70">No ticket found.</p></Drawer>
  return (
    <Drawer title="Digital ticket" wide>
      <div className="mb-4 border border-[#4ade80]/40 bg-[#4ade80]/10 p-3 text-xs text-[#86efac]" role="status">Demo purchase complete · {order.seatIds.length} ticket{order.seatIds.length > 1 ? 's' : ''} · ref {order.reference}</div>
      {url ? <img src={url} alt={`Digital pass for section ${seat.sectionId}, row ${seat.row}, seat ${seat.number}`} className="w-full border border-white/10" /> : <div className="aspect-[1200/560] animate-pulse bg-white/5" />}
      {order.seatIds.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Tickets in this order">
          {order.seatIds.map((id, i) => <button key={id} type="button" role="tab" aria-selected={i === idx} aria-pressed={i === idx} className="chip" onClick={() => setIdx(i)}>{id}</button>)}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <a className={`btn btn-primary ${url ? '' : 'pointer-events-none opacity-40'}`} href={url} download={`AURENA-DEMO-${seat.id}.png`}>Download ticket (PNG)</a>
        <button type="button" className="btn" onClick={() => setPanel('none')}>Back to arena</button>
      </div>
      <p className="mt-4 text-[11px] leading-relaxed text-silver/55">The QR code encodes only a fictional booking reference. This pass is a portfolio demonstration and carries no real admission validity.</p>
    </Drawer>
  )
}

export function MyTickets() {
  const orders = useApp((s) => s.orders)
  const open = useApp((s) => s.openTicket)
  return (
    <Drawer title="My tickets">
      {orders.length === 0 ? <p className="py-8 text-center text-sm text-silver/70">No demo purchases yet.</p> : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.reference} className="border border-white/10 p-3">
              <div className="flex justify-between text-sm text-white"><span>{o.reference}</span><span>${o.total.toFixed(2)}</span></div>
              <div className="mt-1 text-xs text-silver/60">{o.seatIds.length} seat{o.seatIds.length > 1 ? 's' : ''}: {o.seatIds.join(', ')}</div>
              <div className="mt-1 text-[11px] text-silver/45">{new Date(o.createdAt).toLocaleString()}</div>
              <button type="button" className="btn mt-3" onClick={() => open(o.reference)}>View digital ticket</button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5 text-[11px] text-silver/50">Stored in this browser only (localStorage). It is a demo and offers no real booking security.</p>
    </Drawer>
  )
}
