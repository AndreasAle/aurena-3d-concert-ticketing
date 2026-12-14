import { CATEGORIES } from '../../data/categories'
import type { BaseStatus, CategoryId, Section, Seat, TierId, Vec3 } from '../../types'
import {
  EYE_HEIGHT, FLOOR_BLOCKS, LOWER, UPPER, SEAT_PITCH, STAGE_FOCUS, STAGE_FRONT,
  ringPoint, ringSpeed, tierRowD, tierRowY, type TierSpec,
} from '../arenaSpec'
import { mulberry32 } from '../rng'

const AISLE_HALF = 0.85
const SEED = 0xa17e

export interface ArenaInventory {
  sections: Section[]
  seats: Seat[]
  sectionById: Map<string, Section>
  seatById: Map<string, Seat>
}

const SOLD_RATE: Record<CategoryId, number> = { VIP: 0.55, PREMIUM: 0.45, REGULAR: 0.4, BALCONY: 0.3 }

function pad(n: number, w = 2) {
  return String(n).padStart(w, '0')
}

function facingYaw(x: number, z: number, nx: number, nz: number) {
  // blend inward ring normal (nx,nz) with direction to stage focus
  let sx = STAGE_FOCUS[0] - x
  let sz = STAGE_FOCUS[2] - z
  const sl = Math.hypot(sx, sz) || 1
  sx /= sl
  sz /= sl
  const bx = nx * 0.4 + sx * 0.6
  const bz = nz * 0.4 + sz * 0.6
  return Math.atan2(bx, bz)
}

function describeView(tier: TierId, eye: Vec3) {
  const dx = eye[0] - STAGE_FRONT[0]
  const dz = eye[2] - STAGE_FRONT[2]
  const off = (Math.atan2(Math.abs(dx), Math.max(0.001, dz)) * 180) / Math.PI
  const lateral = off < 22 ? 'Centre' : off < 55 ? 'Angled' : 'Side'
  const tierLabel = tier === 'floor' ? 'Floor' : tier === 'lower' ? 'Lower bowl' : 'Upper panoramic'
  return { off, label: `${tierLabel} · ${lateral} view` }
}

interface RawSeat {
  x: number; y: number; z: number; yaw: number; row: number; number: number
}

function finalize(
  sectionId: string, tier: TierId, category: CategoryId, raws: RawSeat[], lastRow: number, startIndex: number, rand: () => number,
): Seat[] {
  const rowCounts = new Map<number, number>()
  raws.forEach((r) => rowCounts.set(r.row, (rowCounts.get(r.row) ?? 0) + 1))
  return raws.map((r, i) => {
    const eye: Vec3 = [r.x, r.y + EYE_HEIGHT, r.z]
    const dist = Math.hypot(eye[0] - STAGE_FRONT[0], eye[1] - STAGE_FRONT[1], eye[2] - STAGE_FRONT[2])
    const { off, label } = describeView(tier, eye)
    const n = rowCounts.get(r.row) ?? 0
    const accessible = r.row === lastRow && (r.number <= 2 || r.number > n - 2)
    const roll = rand()
    let baseStatus: BaseStatus = 'available'
    if (accessible) baseStatus = roll < 0.25 ? 'sold' : 'available'
    else if (roll < SOLD_RATE[category]) baseStatus = 'sold'
    else if (roll < SOLD_RATE[category] + 0.04) baseStatus = 'reserved'
    else if (roll < SOLD_RATE[category] + 0.07) baseStatus = 'held'
    return {
      index: startIndex + i,
      id: `${sectionId}-R${pad(r.row)}-S${pad(r.number)}`,
      sectionId, tier, row: r.row, number: r.number, category,
      price: CATEGORIES[category].price,
      baseStatus,
      position: [r.x, r.y, r.z] as Vec3,
      yaw: r.yaw,
      eye,
      accessible,
      distanceToStage: dist,
      offAxisDeg: off,
      viewType: label,
    }
  })
}

function boundsOf(seats: Seat[]) {
  const min: Vec3 = [Infinity, Infinity, Infinity]
  const max: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (const s of seats) for (let a = 0; a < 3; a++) {
    min[a] = Math.min(min[a], s.position[a]); max[a] = Math.max(max[a], s.position[a])
  }
  return { min, max, center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2] as Vec3 }
}

function bowlSection(
  tier: TierId, spec: TierSpec, id: string, name: string, category: CategoryId, phi0: number, phi1: number,
  startIndex: number, rand: () => number,
): { section: Section; seats: Seat[] } {
  const raws: RawSeat[] = []
  for (let k = 0; k < spec.rows; k++) {
    const d = tierRowD(spec, k)
    const y = tierRowY(spec, k)
    const rMid = ringSpeed(d, (phi0 + phi1) / 2)
    let phi = phi0 + AISLE_HALF / rMid
    const end = phi1 - AISLE_HALF / rMid
    let num = 0
    for (;;) {
      const half = (SEAT_PITCH * 0.5) / ringSpeed(d, phi)
      if (phi + half > end) break
      phi += half
      const [x, z] = ringPoint(d, phi)
      // inward normal of the ring
      const [x2, z2] = ringPoint(d - 1, phi)
      const nl = Math.hypot(x2 - x, z2 - z) || 1
      num += 1
      raws.push({ x, y, z, yaw: facingYaw(x, z, (x2 - x) / nl, (z2 - z) / nl), row: k + 1, number: num })
      phi += half
    }
  }
  const seats = finalize(id, tier, category, raws, spec.rows, startIndex, rand)
  const { min, max, center } = boundsOf(seats)
  const footprint: [number, number][] = []
  const phiA = phi0 + AISLE_HALF / ringSpeed(spec.d0, phi0)
  const phiB = phi1 - AISLE_HALF / ringSpeed(spec.d0, phi1)
  const dIn = spec.d0 - spec.rowDepth * 0.5
  const dOut = tierRowD(spec, spec.rows - 1) + spec.rowDepth * 0.5
  const N = 10
  for (let i = 0; i <= N; i++) footprint.push(ringPoint(dIn, phiA + ((phiB - phiA) * i) / N))
  for (let i = N; i >= 0; i--) footprint.push(ringPoint(dOut, phiA + ((phiB - phiA) * i) / N))
  const section: Section = {
    id, name, tier, category, seatStart: startIndex, seatEnd: startIndex + seats.length, rows: spec.rows,
    center, min, max, footprint, phiRange: [(phi0 * 180) / Math.PI, (phi1 * 180) / Math.PI],
    rowOffsets: Array.from({ length: spec.rows }, (_, k) => tierRowD(spec, k)),
    rowHeights: Array.from({ length: spec.rows }, (_, k) => tierRowY(spec, k)),
  }
  return { section, seats }
}

function floorSection(
  block: typeof FLOOR_BLOCKS.vip, i: number, id: string, name: string, category: CategoryId, startIndex: number, rand: () => number,
): { section: Section; seats: Seat[] } {
  const x0 = block.xs[i] + 0.7
  const x1 = block.xs[i + 1] - 0.7
  const n = Math.floor((x1 - x0) / SEAT_PITCH)
  const startX = (x0 + x1) / 2 - ((n - 1) * SEAT_PITCH) / 2
  const raws: RawSeat[] = []
  for (let r = 1; r <= block.rows; r++) {
    const z = block.z0 + (r - 1) * block.rowDepth
    const y = (r - 1) * block.rise
    for (let s = 1; s <= n; s++) raws.push({ x: startX + (s - 1) * SEAT_PITCH, y, z, yaw: Math.PI, row: r, number: s })
  }
  const seats = finalize(id, 'floor', category, raws, block.rows, startIndex, rand)
  const { min, max, center } = boundsOf(seats)
  const zA = block.z0 - 0.6
  const zB = block.z0 + (block.rows - 1) * block.rowDepth + 0.6
  return {
    seats,
    section: {
      id, name, tier: 'floor', category, seatStart: startIndex, seatEnd: startIndex + seats.length, rows: block.rows,
      center, min, max, footprint: [[x0, zA], [x1, zA], [x1, zB], [x0, zB]], phiRange: [0, 0],
      rowOffsets: Array.from({ length: block.rows }, (_, k) => block.z0 + k * block.rowDepth),
      rowHeights: Array.from({ length: block.rows }, (_, k) => k * block.rise),
    },
  }
}

export function generateInventory(): ArenaInventory {
  const rand = mulberry32(SEED)
  const sections: Section[] = []
  const seats: Seat[] = []
  const push = (r: { section: Section; seats: Seat[] }) => {
    sections.push(r.section)
    seats.push(...r.seats)
  }
  const rad = (d: number) => (d * Math.PI) / 180

  ;['A', 'B', 'C'].forEach((l, i) => push(floorSection(FLOOR_BLOCKS.vip, i, `V${i + 1}`, `VIP ${l}`, 'VIP', seats.length, rand)))
  ;['D', 'E', 'F'].forEach((l, i) => push(floorSection(FLOOR_BLOCKS.premium, i, `F${i + 1}`, `Floor ${l}`, 'PREMIUM', seats.length, rand)))

  const LOW_SECTIONS = 10
  const lowSpan = 26
  for (let i = 0; i < LOW_SECTIONS; i++) {
    const a = -130 + i * lowSpan
    const centre = a + lowSpan / 2
    const cat: CategoryId = Math.abs(centre) <= 66 ? 'PREMIUM' : 'REGULAR'
    const id = String(101 + i)
    push(bowlSection('lower', LOWER, id, `Section ${id}`, cat, rad(a), rad(a + lowSpan), seats.length, rand))
  }
  const UP_SECTIONS = 12
  const upSpan = 22.5
  for (let i = 0; i < UP_SECTIONS; i++) {
    const a = -135 + i * upSpan
    const id = String(201 + i)
    push(bowlSection('upper', UPPER, id, `Section ${id}`, 'BALCONY', rad(a), rad(a + upSpan), seats.length, rand))
  }
  return {
    sections, seats,
    sectionById: new Map(sections.map((s) => [s.id, s])),
    seatById: new Map(seats.map((s) => [s.id, s])),
  }
}
