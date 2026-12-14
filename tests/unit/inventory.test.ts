import { describe, expect, it } from 'vitest'
import { SEATS, SECTIONS, getSeat } from '../../src/data/inventory'
import { generateInventory } from '../../src/engines/seatingGenerator'
import { ellipseOffset, surfaceHeight, LOWER, UPPER } from '../../src/engines/arenaSpec'

describe('seat inventory', () => {
  it('has 4k-8k seats and a consistent index', () => {
    expect(SEATS.length).toBeGreaterThanOrEqual(4000)
    expect(SEATS.length).toBeLessThanOrEqual(8000)
    SEATS.forEach((s, i) => expect(s.index).toBe(i))
  })
  it('has unique seat ids and resolves them', () => {
    expect(new Set(SEATS.map((s) => s.id)).size).toBe(SEATS.length)
    expect(getSeat(SEATS[100].id)).toBe(SEATS[100])
  })
  it('is deterministic', () => {
    const again = generateInventory()
    expect(again.seats.map((s) => s.baseStatus).join()).toBe(SEATS.map((s) => s.baseStatus).join())
    expect(again.seats[777].position).toEqual(SEATS[777].position)
  })
  it('assigns consistent category prices', () => {
    const prices = { VIP: 249, PREMIUM: 149, REGULAR: 89, BALCONY: 49 }
    SEATS.forEach((s) => expect(s.price).toBe(prices[s.category]))
    expect(new Set(SEATS.map((s) => s.category)).size).toBe(4)
  })
  it('sections own contiguous seat ranges', () => {
    let cursor = 0
    for (const sec of SECTIONS) {
      expect(sec.seatStart).toBe(cursor)
      cursor = sec.seatEnd
      for (let i = sec.seatStart; i < sec.seatEnd; i++) expect(SEATS[i].sectionId).toBe(sec.id)
    }
    expect(cursor).toBe(SEATS.length)
  })
  it('places bowl seats on the tier profile (no floating seats)', () => {
    for (const s of SEATS.filter((x) => x.tier !== 'floor').filter((_, i) => i % 7 === 0)) {
      const d = ellipseOffset(s.position[0], s.position[2])
      const spec = s.tier === 'lower' ? LOWER : UPPER
      expect(d).toBeGreaterThan(spec.d0 - 0.2)
      expect(Math.abs(surfaceHeight(d) - s.position[1])).toBeLessThan(spec.rise + 0.05)
    }
  })
  it('eye height is ~1.15 m above the seat floor', () => {
    for (const s of SEATS.filter((_, i) => i % 50 === 0)) expect(s.eye[1] - s.position[1]).toBeCloseTo(1.15, 5)
  })
  it('has no overlapping seats in a row', () => {
    for (const sec of SECTIONS) {
      for (let i = sec.seatStart + 1; i < sec.seatEnd; i++) {
        const a = SEATS[i - 1], b = SEATS[i]
        if (a.row !== b.row) continue
        expect(Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2])).toBeGreaterThan(0.45)
      }
    }
  })
  it('flags accessible seats', () => {
    expect(SEATS.filter((s) => s.accessible).length).toBeGreaterThan(20)
  })
  it('VIP seats are closer to the stage than balcony seats on average', () => {
    const avg = (c: string) => { const l = SEATS.filter((s) => s.category === c); return l.reduce((a, s) => a + s.distanceToStage, 0) / l.length }
    expect(avg('VIP')).toBeLessThan(avg('PREMIUM'))
    expect(avg('PREMIUM')).toBeLessThan(avg('BALCONY'))
  })
})
