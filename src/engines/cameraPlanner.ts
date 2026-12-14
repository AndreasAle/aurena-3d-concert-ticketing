import type { Section, Seat, Vec3 } from '../types'
import { EYE_HEIGHT, STAGE_FOCUS, ellipseOffset, isBlocked, pathIsClear, ringPoint } from './arenaSpec'

export interface Pose { pos: Vec3; target: Vec3; fov: number }

export const OVERVIEW: Pose = { pos: [0, 96, 128], target: [0, 4, -4], fov: 42 }
export const INTRO_START: Pose = { pos: [-150, 38, 190], target: [0, 10, -10], fov: 36 }

/** Where the drone settles to frame a whole section (computed from the section's bounds). */
export function sectionPose(sec: Section): Pose {
  const [cx, cy, cz] = sec.center
  const size = Math.hypot(sec.max[0] - sec.min[0], sec.max[2] - sec.min[2])
  let dir: [number, number]
  if (sec.tier === 'floor') dir = [0, 1]
  else {
    const l = Math.hypot(cx, cz) || 1
    dir = [-cx / l, -cz / l] // inward: towards the arena centre
  }
  const back = sec.tier === 'floor' ? 17 : Math.max(24, size * 0.9)
  const up = sec.tier === 'floor' ? 12 : sec.tier === 'lower' ? 12 : 16
  let pos: Vec3 = [cx + dir[0] * back, cy + up, cz + dir[1] * back]
  // keep drone safely inside the bowl & above surfaces
  for (let i = 0; i < 12 && isBlocked(pos, 1.5); i++) pos = [pos[0], pos[1] + 2.5, pos[2]]
  return { pos, target: [cx, cy + 0.6, cz], fov: 44 }
}

/** First-person pose at the seat. `yaw0` is the heading that points at the stage. */
export function seatPose(seat: Seat): Pose & { yaw0: number; pitch0: number } {
  const eye = seat.eye
  const dx = STAGE_FOCUS[0] - eye[0]
  const dz = STAGE_FOCUS[2] - eye[2]
  const yaw0 = Math.atan2(dx, dz) // heading such that forward = (sin yaw, cos yaw)
  const horiz = Math.hypot(dx, dz)
  const pitch0 = Math.atan2(STAGE_FOCUS[1] - eye[1], horiz)
  const target: Vec3 = [eye[0] + Math.sin(yaw0) * 10, eye[1] + Math.tan(pitch0) * 10, eye[2] + Math.cos(yaw0) * 10]
  return { pos: eye, target, fov: 55, yaw0, pitch0 }
}

const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

/**
 * Build a collision-validated path (list of waypoints) from `from` to `to`.
 * Tries a direct line, then routes the drone up and over the roof rim / out of the bowl.
 * Always returns a path whose segments pass `pathIsClear` or, as a last resort, the high route.
 */
export function planPath(from: Vec3, to: Vec3, approachFromAbove = false): Vec3[] {
  const candidates: Vec3[][] = []
  const above = (p: Vec3, h: number): Vec3 => [p[0], Math.max(p[1], h), p[2]]
  if (!approachFromAbove) candidates.push([from, to])
  const dFrom = ellipseOffset(from[0], from[2])
  const outside = dFrom > 22
  if (approachFromAbove) {
    const hover: Vec3 = [to[0], to[1] + 7, to[2]]
    const [bx, bz] = pushOut(to, 3.2)
    const behind: Vec3 = [bx, to[1] + 5.5, bz]
    candidates.push([from, behind, hover.slice() as Vec3, to])
    candidates.push([from, above(lerp3(from, behind, 0.5), 45), above(behind, 38), behind, to])
  }
  const peak = 44
  candidates.push([from, above(lerp3(from, to, 0.35), peak), above(lerp3(from, to, 0.75), peak), to])
  candidates.push([from, above(from, 60), above(lerp3(from, to, 0.6), 60), above(to, 40), to])
  if (outside) candidates.push([from, [from[0] * 0.5, 70, from[2] * 0.4], [to[0], 42, to[2]], to])
  for (const c of candidates) if (pathIsClear(c)) return c
  return candidates[candidates.length - 1]
}

function pushOut(p: Vec3, m: number): [number, number] {
  // step away from the stage (towards the back of the row)
  const dx = p[0] - 0
  const dz = p[2] - -38
  const l = Math.hypot(dx, dz) || 1
  return [p[0] + (dx / l) * m, p[2] + (dz / l) * m]
}

/** Public helper used by the unit tests & HUD. */
export function sectionRingPoint(d: number, phiDeg: number) {
  return ringPoint(d, (phiDeg * Math.PI) / 180)
}
export { EYE_HEIGHT }
