import { useMemo } from 'react'
import { SECTIONS, SEATS } from '../data/inventory'
import { CATEGORIES } from '../data/categories'
import { useApp } from '../store/useApp'
import type { Section } from '../types'

export interface SectionStat { section: Section; available: number; total: number; from: number }

/** Availability per section, taking my own purchases into account. */
export function useSectionStats() {
  const orders = useApp((s) => s.orders)
  return useMemo(() => {
    const mine = new Set(orders.flatMap((o) => o.seatIds))
    const map = new Map<string, SectionStat>()
    for (const sec of SECTIONS) {
      let available = 0
      for (let i = sec.seatStart; i < sec.seatEnd; i++) if (SEATS[i].baseStatus === 'available' && !mine.has(SEATS[i].id)) available++
      map.set(sec.id, { section: sec, available, total: sec.seatEnd - sec.seatStart, from: CATEGORIES[sec.category].price })
    }
    return map
  }, [orders])
}
export const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
