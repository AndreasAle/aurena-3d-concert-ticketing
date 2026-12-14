import { HOLD_MS, SERVICE_FEE_RATE } from '../data/categories'
import type { BaseStatus, Seat, SeatStatus } from '../types'

export interface PricedLine { seatId: string; label: string; category: string; price: number }
export interface Totals { quantity: number; subtotal: number; fee: number; total: number }

const cents = (n: number) => Math.round(n * 100) / 100

export function computeTotals(seats: Pick<Seat, 'price'>[]): Totals {
  const subtotal = seats.reduce((a, s) => a + s.price, 0)
  const fee = cents(subtotal * SERVICE_FEE_RATE)
  return { quantity: seats.length, subtotal, fee, total: cents(subtotal + fee) }
}

export interface Holds { [seatId: string]: number }

/** Returns [activeHolds, expiredSeatIds]. */
export function sweepHolds(holds: Holds, now: number): [Holds, string[]] {
  const active: Holds = {}
  const expired: string[] = []
  for (const [id, exp] of Object.entries(holds)) {
    if (exp > now) active[id] = exp
    else expired.push(id)
  }
  return [active, expired]
}
export const newHold = (now: number) => now + HOLD_MS

export interface StatusContext {
  picked: ReadonlySet<string>
  cart: ReadonlySet<string>
  purchased: ReadonlySet<string>
  hoverSeat?: string | null
}

export function resolveStatus(seat: Seat, ctx: StatusContext): SeatStatus {
  if (ctx.purchased.has(seat.id)) return 'sold'
  const base: BaseStatus = seat.baseStatus
  if (base !== 'available') return base
  if (ctx.cart.has(seat.id) || ctx.picked.has(seat.id)) return 'selected'
  if (ctx.hoverSeat === seat.id) return 'hovered'
  return 'available'
}
export const isSelectable = (s: SeatStatus) => s === 'available' || s === 'hovered' || s === 'selected'

export interface CustomerDetails { name: string; email: string; phone: string; cardLast4: string }
export interface Validation { ok: boolean; errors: Partial<Record<keyof CustomerDetails, string>> }

export function validateCustomer(c: CustomerDetails): Validation {
  const errors: Validation['errors'] = {}
  if (c.name.trim().length < 2) errors.name = 'Enter your full name'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email.trim())) errors.email = 'Enter a valid email address'
  if (c.phone.replace(/\D/g, '').length < 7) errors.phone = 'Enter a phone number (7+ digits)'
  if (!/^\d{4}$/.test(c.cardLast4)) errors.cardLast4 = 'Demo card: enter any 4 digits'
  return { ok: Object.keys(errors).length === 0, errors }
}

export function makeReference(seed: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let x = seed >>> 0 || 1
  let out = ''
  for (let i = 0; i < 8; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    out += alphabet[(x >>> 27) % alphabet.length]
  }
  return `AUR-DEMO-${out}`
}

/** Suggest `count` adjacent available seats in the same row near `anchor`. */
export function suggestAdjacent(anchor: Seat, rowSeats: Seat[], count: number, isFree: (s: Seat) => boolean): Seat[] {
  const row = rowSeats.filter((s) => s.row === anchor.row && s.sectionId === anchor.sectionId).sort((a, b) => a.number - b.number)
  let best: Seat[] = []
  let bestDist = Infinity
  for (let i = 0; i + count <= row.length; i++) {
    const win = row.slice(i, i + count)
    if (!win.every(isFree)) continue
    if (win.some((s, k) => k > 0 && s.number !== win[k - 1].number + 1)) continue
    const d = Math.abs(win[0].number + count / 2 - anchor.number)
    if (d < bestDist) { bestDist = d; best = win }
  }
  return best
}
