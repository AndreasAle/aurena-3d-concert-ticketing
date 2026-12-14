import QRCode from 'qrcode'
import { CATEGORIES, EVENT } from '../../data/categories'
import type { Seat } from '../../types'
import type { Order } from '../../store/useApp'

export const TICKET_W = 1200
export const TICKET_H = 560

/** Draws a digital pass on a canvas. The QR encodes only the fictional booking reference. */
export async function renderTicket(order: Order, seat: Seat): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas')
  c.width = TICKET_W
  c.height = TICKET_H
  const g = c.getContext('2d')!
  const cat = CATEGORIES[seat.category]
  const bg = g.createLinearGradient(0, 0, TICKET_W, TICKET_H)
  bg.addColorStop(0, '#0D1020'); bg.addColorStop(0.6, '#140f2e'); bg.addColorStop(1, '#07080D')
  g.fillStyle = bg; g.fillRect(0, 0, TICKET_W, TICKET_H)
  // violet aurora
  const rg = g.createRadialGradient(300, 80, 10, 300, 80, 520)
  rg.addColorStop(0, 'rgba(139,92,246,.55)'); rg.addColorStop(1, 'rgba(139,92,246,0)')
  g.fillStyle = rg; g.fillRect(0, 0, TICKET_W, TICKET_H)
  // category edge
  g.fillStyle = cat.color; g.fillRect(0, 0, 14, TICKET_H)
  // perforation
  g.strokeStyle = 'rgba(220,226,236,.35)'; g.setLineDash([6, 8]); g.beginPath(); g.moveTo(860, 28); g.lineTo(860, TICKET_H - 28); g.stroke(); g.setLineDash([])
  g.textBaseline = 'alphabetic'
  const font = '"Avenir Next","Century Gothic","Helvetica Neue",Arial,sans-serif'
  const txt = (s: string, x: number, y: number, size: number, color = '#DCE2EC', weight = 400, spacing = 0) => {
    g.font = `${weight} ${size}px ${font}`; g.fillStyle = color
    ;(g as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`
    g.fillText(s, x, y)
  }
  txt('AURENA', 56, 78, 28, '#fff', 800, 12)
  txt('YOUR SEAT. YOUR PERSPECTIVE.', 56, 106, 13, 'rgba(220,226,236,.6)', 500, 4)
  txt(EVENT.name, 52, 226, 118, '#ffffff', 800, -2)
  txt(EVENT.subtitle.toUpperCase(), 58, 262, 20, '#C4B5FD', 400, 10)
  const field = (label: string, value: string, x: number, y: number, color = '#fff') => {
    txt(label.toUpperCase(), x, y, 12, 'rgba(220,226,236,.55)', 500, 4)
    txt(value, x, y + 34, 30, color, 700, 0)
  }
  field('Date', EVENT.dateLabel, 56, 318)
  field('Doors / Show', '18:30 / 20:30', 400, 318)
  field('Category', cat.label, 640, 318, cat.color)
  field('Venue', EVENT.venue, 56, 396)
  field('Section', seat.sectionId, 56, 474)
  field('Row', String(seat.row), 250, 474)
  field('Seat', String(seat.number), 380, 474)
  field('Price', `$${seat.price}`, 640, 474)
  // right stub
  const qr = document.createElement('canvas')
  await QRCode.toCanvas(qr, `${order.reference}|${seat.id}|DEMO`, { margin: 1, width: 230, color: { dark: '#07080D', light: '#DCE2EC' } })
  g.fillStyle = '#DCE2EC'; g.fillRect(902, 60, 246, 246)
  g.drawImage(qr, 910, 68, 230, 230)
  txt('BOOKING REFERENCE', 902, 346, 12, 'rgba(220,226,236,.55)', 500, 3)
  txt(order.reference, 902, 378, 22, '#fff', 700, 1)
  txt('TOTAL PAID (DEMO)', 902, 430, 12, 'rgba(220,226,236,.55)', 500, 3)
  txt(`$${order.total.toFixed(2)}`, 902, 468, 30, '#D4AF76', 800, 0)
  // demo ribbon
  g.save(); g.translate(TICKET_W - 6, 40); g.rotate(Math.PI / 2)
  txt('DEMONSTRATION · NO ADMISSION VALIDITY', 0, 0, 12, '#ff8da1', 700, 5)
  g.restore()
  txt('PORTFOLIO DEMO · FICTIONAL EVENT · NOT A REAL TICKET', 56, TICKET_H - 16, 11, 'rgba(255,141,161,.85)', 600, 3)
  return c
}
