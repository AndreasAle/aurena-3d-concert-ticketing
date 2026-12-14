import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CategoryId } from '../types'
import { SEATS, getSeat } from '../data/inventory'
import { newHold, sweepHolds, makeReference, computeTotals, type CustomerDetails, type Holds } from '../engines/booking'
import type { CamState } from '../engines/cameraMachine'

export type Quality = 'low' | 'medium' | 'high'
export type Panel = 'none' | 'cart' | 'checkout' | 'ticket' | 'tickets' | 'map' | 'filters' | 'settings'

export interface Order {
  reference: string
  seatIds: string[]
  customer: { name: string; email: string }
  subtotal: number
  fee: number
  total: number
  createdAt: number
}

interface Toast { id: number; text: string }

export interface AppState {
  cam: CamState
  sectionId: string | null
  previewSeatId: string | null
  hoverSectionId: string | null
  hoverSeatId: string | null
  introSeen: boolean

  picked: string[]
  holds: Holds
  orders: Order[]
  lastOrder: string | null

  filters: { categories: CategoryId[]; maxPrice: number; onlyAvailable: boolean; accessibleOnly: boolean }
  quality: Quality
  qualityAuto: boolean
  reducedEffects: boolean
  panel: Panel
  toasts: Toast[]

  setCam: (c: CamState) => void
  setSection: (id: string | null) => void
  setPreviewSeat: (id: string | null) => void
  setHoverSection: (id: string | null) => void
  setHoverSeat: (id: string | null) => void
  setIntroSeen: () => void
  togglePick: (id: string) => void
  setPicked: (ids: string[]) => void
  clearPicked: () => void
  addPickedToCart: () => number
  addSeatsToCart: (ids: string[]) => number
  removeFromCart: (id: string) => void
  clearCart: () => void
  sweep: (now?: number) => void
  checkout: (c: CustomerDetails) => Order
  setFilters: (f: Partial<AppState['filters']>) => void
  setQuality: (q: Quality, auto?: boolean) => void
  setReducedEffects: (v: boolean) => void
  setPanel: (p: Panel) => void
  toast: (text: string) => void
  dismissToast: (id: number) => void
  openTicket: (ref: string) => void
}

let toastId = 1

/** A seat can be taken only if the base inventory says available and I do not already own it. */
export function isSeatFree(id: string, s: Pick<AppState, 'orders'>): boolean {
  const seat = getSeat(id)
  if (!seat || seat.baseStatus !== 'available') return false
  return !s.orders.some((o) => o.seatIds.includes(id))
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      cam: 'INTRO',
      sectionId: null,
      previewSeatId: null,
      hoverSectionId: null,
      hoverSeatId: null,
      introSeen: false,
      picked: [],
      holds: {},
      orders: [],
      lastOrder: null,
      filters: { categories: [], maxPrice: 249, onlyAvailable: false, accessibleOnly: false },
      quality: 'medium',
      qualityAuto: true,
      reducedEffects: false,
      panel: 'none',
      toasts: [],

      setCam: (cam) => set({ cam }),
      setSection: (sectionId) => set({ sectionId }),
      setPreviewSeat: (previewSeatId) => set({ previewSeatId }),
      setHoverSection: (hoverSectionId) => set((s) => (s.hoverSectionId === hoverSectionId ? s : { hoverSectionId })),
      setHoverSeat: (hoverSeatId) => set((s) => (s.hoverSeatId === hoverSeatId ? s : { hoverSeatId })),
      setIntroSeen: () => set({ introSeen: true }),

      togglePick: (id) => {
        const s = get()
        if (!isSeatFree(id, s)) return
        if (s.holds[id]) return
        set({ picked: s.picked.includes(id) ? s.picked.filter((x) => x !== id) : [...s.picked, id] })
      },
      setPicked: (ids) => set((s) => ({ picked: [...new Set(ids)].filter((id) => isSeatFree(id, s) && !s.holds[id]) })),
      clearPicked: () => set({ picked: [] }),

      addSeatsToCart: (ids) => {
        const s = get()
        const holds = { ...s.holds }
        let added = 0
        const now = Date.now()
        for (const id of ids) {
          if (!isSeatFree(id, s) || holds[id]) continue // duplicate / unavailable rejected
          holds[id] = newHold(now)
          added++
        }
        set({ holds, picked: s.picked.filter((id) => !ids.includes(id)) })
        return added
      },
      addPickedToCart: () => {
        const ids = get().picked
        const n = get().addSeatsToCart(ids)
        if (n) get().toast(`${n} seat${n > 1 ? 's' : ''} held for 5:00 — complete checkout to keep them`)
        return n
      },
      removeFromCart: (id) =>
        set((s) => {
          const holds = { ...s.holds }
          delete holds[id]
          return { holds }
        }),
      clearCart: () => set({ holds: {} }),
      sweep: (now = Date.now()) => {
        const s = get()
        const [active, expired] = sweepHolds(s.holds, now)
        if (expired.length) {
          set({ holds: active })
          get().toast(`${expired.length} held seat${expired.length > 1 ? 's' : ''} released (5-minute hold expired)`)
        }
      },
      checkout: (customer) => {
        const s = get()
        const ids = Object.keys(s.holds).filter((id) => isSeatFree(id, s))
        const seats = ids.map((id) => getSeat(id)!)
        const t = computeTotals(seats)
        const order: Order = {
          reference: makeReference((Date.now() ^ (SEATS.length * 2654435761)) >>> 0),
          seatIds: ids,
          customer: { name: customer.name.trim(), email: customer.email.trim() },
          subtotal: t.subtotal, fee: t.fee, total: t.total, createdAt: Date.now(),
        }
        set({ orders: [order, ...s.orders], holds: {}, picked: [], lastOrder: order.reference, panel: 'ticket' })
        return order
      },
      setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
      setQuality: (quality, auto = false) => set({ quality, qualityAuto: auto }),
      setReducedEffects: (reducedEffects) => set({ reducedEffects }),
      setPanel: (panel) => set({ panel }),
      toast: (text) => {
        const id = toastId++
        set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text }] }))
        setTimeout(() => get().dismissToast(id), 4200)
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      openTicket: (ref) => set({ lastOrder: ref, panel: 'ticket' }),
    }),
    {
      name: 'aurena-demo-v1',
      // Demo persistence only: localStorage is per-browser and offers NO multi-user guarantees.
      partialize: (s) => ({ holds: s.holds, orders: s.orders, quality: s.quality, qualityAuto: s.qualityAuto, reducedEffects: s.reducedEffects }),
      onRehydrateStorage: () => (state) => state?.sweep(),
    },
  ),
)

/** Selectors for derived sets */
export const selectCartIds = (s: AppState) => Object.keys(s.holds)
