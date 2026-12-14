/**
 * Single source of truth for arena dimensions. All values are in metres and share
 * one coordinate system with seats and cameras.  +Y up, stage at -Z facing +Z.
 */
import type { Vec3 } from '../types'

export const FLOOR_RX = 30
export const FLOOR_RZ = 46

export const STAGE = {
  cx: 0,
  cz: -38,
  width: 34,
  depth: 14,
  deck: 1.6,
  /** front edge z */
  frontZ: -31,
  backZ: -45,
  wallHeight: 17,
}
/** Point the audience looks at (performer head height). */
export const STAGE_FOCUS: Vec3 = [0, STAGE.deck + 3.4, -37]
/** Reference point for distance estimates: centre of the stage front edge, deck level + 1.7 m. */
export const STAGE_FRONT: Vec3 = [0, STAGE.deck + 1.7, STAGE.frontZ]

export const SEAT_PITCH = 0.6
export const EYE_HEIGHT = 1.15

export interface TierSpec {
  rows: number
  d0: number // radial offset of first row from floor ellipse
  rowDepth: number
  y0: number
  rise: number
}
export const LOWER: TierSpec = { rows: 10, d0: 2.4, rowDepth: 0.92, y0: 0.55, rise: 0.4 }
export const UPPER: TierSpec = { rows: 8, d0: 17.2, rowDepth: 0.98, y0: 9.4, rise: 0.62 }
export const WALKWAY_Y = 4.6
export const WALL_INNER_D = 26.2
export const WALL_OUTER_D = 28.4
export const WALL_TOP = 23
export const RIM = { d0: 23, d1: 35, y0: 25.5, y1: 30.5 }
export const FLOOR_BLOCKS = {
  vip: { rows: 8, z0: -27, rowDepth: 0.98, rise: 0.1, xs: [-17.4, -5.8, 5.8, 17.4] },
  premium: { rows: 10, z0: -18.2, rowDepth: 0.98, rise: 0.1, xs: [-19.8, -6.6, 6.6, 19.8] },
}

/** Position on the scaled-ellipse ring at radial offset d and bowl angle phi (rad; 0 = far end +Z, increasing toward +X). */
export function ringPoint(d: number, phi: number): [number, number] {
  return [(FLOOR_RX + d) * Math.sin(phi), (FLOOR_RZ + d) * Math.cos(phi)]
}
export function ringSpeed(d: number, phi: number): number {
  const a = (FLOOR_RX + d) * Math.cos(phi)
  const b = -(FLOOR_RZ + d) * Math.sin(phi)
  return Math.hypot(a, b)
}

/** Solve for ellipse offset d of an arbitrary xz point (negative => inside floor ellipse). */
export function ellipseOffset(x: number, z: number): number {
  let lo = -FLOOR_RX + 0.5
  let hi = 140
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2
    const v = (x / (FLOOR_RX + mid)) ** 2 + (z / (FLOOR_RZ + mid)) ** 2
    if (v > 1) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

export function tierRowD(t: TierSpec, k: number) {
  return t.d0 + k * t.rowDepth
}
export function tierRowY(t: TierSpec, k: number) {
  return t.y0 + k * t.rise
}

/** Height of the walkable/seating surface at radial offset d (piecewise linear, used for collision + sanity checks). */
export function surfaceHeight(d: number): number {
  if (d <= LOWER.d0 - 0.5) return 0
  const lowEnd = tierRowD(LOWER, LOWER.rows - 1)
  if (d <= lowEnd) return Math.max(0, LOWER.y0 + ((d - LOWER.d0) / LOWER.rowDepth) * LOWER.rise)
  if (d <= UPPER.d0 - 0.6) return WALKWAY_Y
  const upEnd = tierRowD(UPPER, UPPER.rows - 1)
  if (d <= upEnd) return UPPER.y0 + ((d - UPPER.d0) / UPPER.rowDepth) * UPPER.rise
  return UPPER.y0 + (UPPER.rows - 1) * UPPER.rise
}

/** Is a point inside solid architecture (used by camera path validation)? */
export function isBlocked(p: Vec3, margin = 0.6): boolean {
  const [x, y, z] = p
  if (y < 0.4) return true
  // stage block incl. LED wall, towers and roof gantry
  if (x > -22 && x < 22 && z > STAGE.backZ - 2 && z < STAGE.frontZ + 0.4 && y < STAGE.wallHeight + 6) return true
  const d = ellipseOffset(x, z)
  // outer shell
  if (d > WALL_INNER_D - 1.2 && y < WALL_TOP + margin) return true
  // roof rim canopy
  if (d > RIM.d0 && d < RIM.d1 && y > RIM.y0 - margin && y < RIM.y1 + margin) return true
  if (d > 0 && d < WALL_INNER_D && y < surfaceHeight(d) + margin) return true
  if (d <= 0 && y < margin) return true
  return false
}
/** Sample a polyline (Catmull-Rom-like linear sampling) and report first blocked point. */
export function pathIsClear(points: Vec3[], step = 1.5): boolean {
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]
    const b = points[i + 1]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const n = Math.max(1, Math.ceil(len / step))
    for (let s = 0; s <= n; s++) {
      const t = s / n
      const p: Vec3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
      if (isBlocked(p, i === points.length - 2 && s > n * 0.7 ? 0.2 : 0.6)) return false
    }
  }
  return true
}
