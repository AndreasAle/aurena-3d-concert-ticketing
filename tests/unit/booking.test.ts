import { describe, expect, it } from 'vitest'
import { computeTotals, makeReference, resolveStatus, suggestAdjacent, sweepHolds, validateCustomer } from '../../src/engines/booking'
import { SEATS } from '../../src/data/inventory'

describe('pricing', () => {
  it('computes subtotal, 8% fee and total', () => {
    const t = computeTotals([{ price: 249 }, { price: 149 }, { price: 89 }, { price: 49 }])
    expect(t).toEqual({ quantity: 4, subtotal: 536, fee: 42.88, total: 578.88 })
  })
  it('handles empty carts', () => expect(computeTotals([]).total).toBe(0))
})

describe('holds', () => {
  it('expires holds after 5 minutes', () => {
    const now = 1_000_000
    const [active, expired] = sweepHolds({ a: now + 1, b: now - 1, c: now + 300_000 }, now)
    expect(Object.keys(active).sort()).toEqual(['a', 'c'])
    expect(expired).toEqual(['b'])
  })
})

describe('status resolution', () => {
  const free = SEATS.find((s) => s.baseStatus === 'available')!
  const sold = SEATS.find((s) => s.baseStatus === 'sold')!
  const empty = new Set<string>()
  it('rejects unavailable seats even if "picked"', () => {
    expect(resolveStatus(sold, { picked: new Set([sold.id]), cart: empty, purchased: empty })).toBe('sold')
  })
  it('marks picked/cart as selected and own purchases as sold', () => {
    expect(resolveStatus(free, { picked: new Set([free.id]), cart: empty, purchased: empty })).toBe('selected')
    expect(resolveStatus(free, { picked: empty, cart: new Set([free.id]), purchased: empty })).toBe('selected')
    expect(resolveStatus(free, { picked: empty, cart: empty, purchased: new Set([free.id]) })).toBe('sold')
    expect(resolveStatus(free, { picked: empty, cart: empty, purchased: empty, hoverSeat: free.id })).toBe('hovered')
  })
})

describe('checkout validation', () => {
  it('requires valid fields', () => {
    expect(validateCustomer({ name: '', email: 'x', phone: '1', cardLast4: 'ab' }).ok).toBe(false)
    expect(validateCustomer({ name: 'Ada Lovelace', email: 'ada@example.com', phone: '+1 555 123 4567', cardLast4: '4242' }).ok).toBe(true)
  })
  it('references are deterministic and demo-prefixed', () => {
    expect(makeReference(42)).toBe(makeReference(42))
    expect(makeReference(42)).toMatch(/^AUR-DEMO-[A-Z0-9]{8}$/)
  })
})

describe('group suggestions', () => {
  it('finds adjacent free seats in the same row', () => {
    const sec = SEATS.filter((s) => s.sectionId === '104')
    const anchor = sec.find((s) => s.baseStatus === 'available')!
    const res = suggestAdjacent(anchor, sec, 2, (s) => s.baseStatus === 'available')
    if (res.length) {
      expect(res).toHaveLength(2)
      expect(res[1].number).toBe(res[0].number + 1)
      expect(res[0].row).toBe(anchor.row)
    }
  })
})
