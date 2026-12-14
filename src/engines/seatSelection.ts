import type { CategoryId, Seat } from '../types'

export interface Filters { categories: CategoryId[]; maxPrice: number; onlyAvailable: boolean; accessibleOnly: boolean }

export function matchesFilter(seat: Seat, f: Filters): boolean {
  if (f.categories.length && !f.categories.includes(seat.category)) return false
  if (seat.price > f.maxPrice) return false
  if (f.accessibleOnly && !seat.accessible) return false
  return true
}
export const seatLabel = (s: Seat) => `Section ${s.sectionId} · Row ${s.row} · Seat ${s.number}`
