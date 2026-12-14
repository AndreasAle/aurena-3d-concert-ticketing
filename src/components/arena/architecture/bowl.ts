import * as THREE from 'three'
import { GeoBuilder } from '../../../utils/geo'
import {
  FLOOR_RX, FLOOR_RZ, LOWER, UPPER, RIM, STAGE, WALKWAY_Y, WALL_INNER_D, WALL_OUTER_D, WALL_TOP,
  ringPoint, ringSpeed, tierRowD, tierRowY, type TierSpec,
} from '../../../engines/arenaSpec'
import type { Vec3 } from '../../../types'

const rad = (d: number) => (d * Math.PI) / 180
export const LOWER_RANGE: [number, number] = [-130, 130]
export const UPPER_RANGE: [number, number] = [-135, 135]
const AISLE_HALF = 0.85

const C = {
  tread: new THREE.Color('#2b2840'),
  aisle: new THREE.Color('#55506f'),
  riser: new THREE.Color('#161424'),
  wall: new THREE.Color('#1a1a28'),
  wallLight: new THREE.Color('#2a2a3c'),
  floor: new THREE.Color('#0e0e17'),
  steel: new THREE.Color('#3b3d4d'),
  trussC: new THREE.Color('#5a5e72'),
}
const p3 = (d: number, phi: number, y: number): Vec3 => { const [x, z] = ringPoint(d, phi); return [x, y, z] }

/** Section boundaries (aisle centres) in degrees for a tier. */
export function aisleAngles(spec: TierSpec, range: [number, number], n: number) {
  const span = (range[1] - range[0]) / n
  void spec
  return Array.from({ length: n + 1 }, (_, i) => range[0] + i * span)
}

function buildTier(b: GeoBuilder, spec: TierSpec, range: [number, number], boundaries: number[]) {
  const step = 2.5
  const n = Math.round((range[1] - range[0]) / step)
  const phis = Array.from({ length: n + 1 }, (_, i) => rad(range[0] + (i * (range[1] - range[0])) / n))
  const colorsFor = (d: number) =>
    phis.slice(0, -1).map((ph, i) => {
      const mid = (ph + phis[i + 1]) / 2
      const near = boundaries.some((bd) => Math.abs(mid - rad(bd)) * ringSpeed(d, mid) < AISLE_HALF)
      return near ? C.aisle : C.tread
    })
  for (let k = 0; k < spec.rows; k++) {
    const d = tierRowD(spec, k)
    const y = tierRowY(spec, k)
    const yPrev = k === 0 ? (spec === LOWER ? 0 : WALKWAY_Y) : tierRowY(spec, k - 1)
    const dA = d - spec.rowDepth / 2
    const dB = d + spec.rowDepth / 2
    const cols = colorsFor(d)
    // tread
    b.strip(phis.map((p) => p3(dA, p, y)), phis.map((p) => p3(dB, p, y)), cols)
    // riser (face towards the stage)
    b.strip(phis.map((p) => p3(dA, p, yPrev)), phis.map((p) => p3(dA, p, y)), C.riser)
    // aisle stair nosing highlights are done in glow
  }
  // side caps
  for (const ph of [phis[0], phis[phis.length - 1]]) {
    const top: Vec3[] = []
    const bot: Vec3[] = []
    for (let k = 0; k < spec.rows; k++) {
      const d = tierRowD(spec, k)
      for (const dd of [d - spec.rowDepth / 2, d + spec.rowDepth / 2]) { top.push(p3(dd, ph, tierRowY(spec, k))); bot.push(p3(dd, ph, 0)) }
    }
    b.strip(top, bot, C.wall)
  }
}

export function buildConcrete() {
  const b = new GeoBuilder()
  const low = aisleAngles(LOWER, LOWER_RANGE, 10)
  const up = aisleAngles(UPPER, UPPER_RANGE, 12)
  buildTier(b, LOWER, LOWER_RANGE, low)
  buildTier(b, UPPER, UPPER_RANGE, up)

  // lower front barrier (towards floor) — full ring where tier exists
  const lowPhis = Array.from({ length: 105 }, (_, i) => rad(LOWER_RANGE[0] + (i * (LOWER_RANGE[1] - LOWER_RANGE[0])) / 104))
  const dFront = LOWER.d0 - LOWER.rowDepth / 2 - 0.25
  b.strip(lowPhis.map((p) => p3(dFront, p, 0)), lowPhis.map((p) => p3(dFront, p, 1.4)), C.wallLight)
  b.strip(lowPhis.map((p) => p3(dFront, p, 1.4)), lowPhis.map((p) => p3(LOWER.d0 - LOWER.rowDepth / 2, p, 1.4)), C.steel)
  // walkway between tiers
  const upPhis = Array.from({ length: 109 }, (_, i) => rad(UPPER_RANGE[0] + (i * (UPPER_RANGE[1] - UPPER_RANGE[0])) / 108))
  const dEndLow = tierRowD(LOWER, LOWER.rows - 1) + LOWER.rowDepth / 2
  const dFrontUp = UPPER.d0 - UPPER.rowDepth / 2
  b.strip(upPhis.map((p) => p3(dEndLow, p, WALKWAY_Y)), upPhis.map((p) => p3(dFrontUp, p, WALKWAY_Y)), C.tread)
  // upper fascia wall (face to the stage)
  b.strip(upPhis.map((p) => p3(dFrontUp, p, WALKWAY_Y)), upPhis.map((p) => p3(dFrontUp, p, UPPER.y0)), C.wallLight)
  // upper rear walkway + inner shell
  const dEndUp = tierRowD(UPPER, UPPER.rows - 1) + UPPER.rowDepth / 2
  const yTop = tierRowY(UPPER, UPPER.rows - 1)
  b.strip(upPhis.map((p) => p3(dEndUp, p, yTop)), upPhis.map((p) => p3(WALL_INNER_D, p, yTop)), C.tread)

  // shell: inner face, outer face, cap (full ring)
  const ring = Array.from({ length: 145 }, (_, i) => rad(-180 + (i * 360) / 144))
  b.strip(ring.map((p) => p3(WALL_INNER_D, p, 0)), ring.map((p) => p3(WALL_INNER_D, p, WALL_TOP)), C.wall)
  b.strip(ring.map((p) => p3(WALL_OUTER_D, p, -0.5)), ring.map((p) => p3(WALL_OUTER_D, p, WALL_TOP)), new THREE.Color('#161622'))
  b.strip(ring.map((p) => p3(WALL_INNER_D, p, WALL_TOP)), ring.map((p) => p3(WALL_OUTER_D, p, WALL_TOP)), C.steel)

  // columns on the facade
  for (let a = -180; a < 180; a += 7.5) {
    const [x, z] = ringPoint(WALL_OUTER_D + 0.55, rad(a))
    const [x2, z2] = ringPoint(WALL_OUTER_D + 0.55, rad(a + 0.5))
    b.box(x, (WALL_TOP + 3) / 2, z, 1.3, WALL_TOP + 3, 1.6, '#1e1f2e', Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
  }
  // concourse columns beside each aisle
  const cols = [...low.map((v) => v), ...up.map((v) => v)]
  for (const a of new Set(up)) {
    const [x, z] = ringPoint(dFrontUp - 0.7, rad(a))
    const [x2, z2] = ringPoint(dFrontUp - 0.7, rad(a + 0.5))
    b.box(x, (WALKWAY_Y + UPPER.y0) / 2, z, 0.8, UPPER.y0 - WALKWAY_Y, 0.8, '#262838', Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
  }
  void cols

  // backstage block + masking walls behind the stage
  b.box(0, 6, STAGE.backZ - 11, 70, 12, 18, '#12121c')
  b.box(0, 12.5, STAGE.backZ - 11, 72, 1, 20, '#272838')
  b.box(-36, 4, STAGE.backZ - 2, 12, 8, 20, '#171724')
  b.box(36, 4, STAGE.backZ - 2, 12, 8, 20, '#171724')
  // stage-end tier side walls masking the wings
  return b.build()
}

/** Dark architectural metal: railings, trusses, rim canopy, speakers. */
export function buildMetal() {
  const b = new GeoBuilder()
  const post = (d: number, phi: number, y: number, h: number) => {
    const a = p3(d, phi, y)
    b.tube(a, [a[0], a[1] + h, a[2]], 0.035, C.steel)
  }
  // lower front rail
  const dF = LOWER.d0 - LOWER.rowDepth / 2 - 0.1
  for (let a = LOWER_RANGE[0]; a < LOWER_RANGE[1]; a += 2.5) {
    b.tube(p3(dF, rad(a), 2.3), p3(dF, rad(a + 2.5), 2.3), 0.04, C.steel)
    if (Math.round(a / 2.5) % 2 === 0) post(dF, rad(a), 1.4, 0.9)
  }
  // upper front rail
  const dU = UPPER.d0 - UPPER.rowDepth / 2 - 0.1
  for (let a = UPPER_RANGE[0]; a < UPPER_RANGE[1]; a += 2.5) {
    b.tube(p3(dU, rad(a), UPPER.y0 + 1.05), p3(dU, rad(a + 2.5), UPPER.y0 + 1.05), 0.04, C.steel)
    b.tube(p3(dU, rad(a), UPPER.y0 + 0.55), p3(dU, rad(a + 2.5), UPPER.y0 + 0.55), 0.025, C.steel)
    if (Math.round(a / 2.5) % 2 === 0) post(dU, rad(a), UPPER.y0, 1.05)
  }
  // aisle handrails
  const rails = (spec: TierSpec, bounds: number[]) => {
    for (const a of bounds) {
      for (const sgn of [-1, 1]) {
        const phi0 = rad(a) + (sgn * 0.62) / ringSpeed(spec.d0, rad(a))
        const from = p3(spec.d0 - 0.3, phi0, tierRowY(spec, 0) + 0.95)
        const to = p3(tierRowD(spec, spec.rows - 1) + 0.3, phi0, tierRowY(spec, spec.rows - 1) + 0.95)
        b.tube(from, to, 0.03, '#7b7f96')
        for (let k = 0; k < spec.rows; k += 3) post(tierRowD(spec, k), phi0, tierRowY(spec, k), 0.95)
      }
    }
  }
  rails(LOWER, aisleAngles(LOWER, LOWER_RANGE, 10))
  rails(UPPER, aisleAngles(UPPER, UPPER_RANGE, 12))

  // roof rim canopy: two chords + radial ribs + zig-zag ring truss
  const N = 96
  const rimPts = (d: number, y: number) => Array.from({ length: N + 1 }, (_, i) => p3(d, rad(-180 + (i * 360) / N), y))
  const inTop = rimPts(RIM.d0, RIM.y0 + 1.6)
  const inBot = rimPts(RIM.d0, RIM.y0)
  const outTop = rimPts(RIM.d1, RIM.y1)
  const outBot = rimPts(RIM.d1, RIM.y1 - 1.1)
  b.strip(inTop, outTop, '#14141f')
  b.strip(outBot, inBot, '#0e0e16')
  b.strip(outTop, outBot, '#1a1a26')
  b.strip(inBot, inTop, '#1a1a26')
  for (let i = 0; i < N; i++) {
    b.tube(inTop[i], inTop[i + 1], 0.12, C.trussC)
    b.tube(inBot[i], inBot[i + 1], 0.12, C.trussC)
    b.tube(i % 2 ? inTop[i] : inBot[i], i % 2 ? inBot[i + 1] : inTop[i + 1], 0.06, C.trussC)
    if (i % 2 === 0) b.tube(inBot[i], outBot[i], 0.14, C.steel)
  }
  // support struts from rim down to the facade
  for (let a = -180; a < 180; a += 15) {
    b.tube(p3(WALL_OUTER_D - 0.4, rad(a), WALL_TOP), p3(RIM.d1 - 2.5, rad(a), RIM.y1 - 1.1), 0.22, C.steel)
  }

  // entrance canopies
  for (const a of ENTRANCES) {
    const phi = rad(a)
    const [x, z] = ringPoint(WALL_OUTER_D + 4.5, phi)
    const [x2, z2] = ringPoint(WALL_OUTER_D + 4.5, phi + 0.01)
    const rot = Math.atan2(x2 - x, z2 - z) + Math.PI / 2
    b.box(x, 9.6, z, 22, 0.6, 11, '#1b1c2a', rot)
  }
  return b.build()
}

export const ENTRANCES = [0, 65, -65, 130, -130]

/** Emissive details (LED ribbon bars, portal frames, aisle step lights, facade washes). HDR vertex colours feed bloom. */
export function buildGlow() {
  const b = new GeoBuilder()
  const violet = new THREE.Color('#8B5CF6').multiplyScalar(2.2)
  const lav = new THREE.Color('#C4B5FD').multiplyScalar(1.8)
  const gold = new THREE.Color('#D4AF76').multiplyScalar(2.0)
  const silver = new THREE.Color('#DCE2EC').multiplyScalar(1.4)

  // aisle step lights (every other row)
  const aisleLights = (spec: TierSpec, bounds: number[]) => {
    for (const a of bounds) {
      for (let k = 0; k < spec.rows; k++) {
        const d = tierRowD(spec, k) - spec.rowDepth / 2 + 0.04
        const [x, z] = ringPoint(d, rad(a))
        const [x2, z2] = ringPoint(d, rad(a) + 0.01)
        b.box(x, tierRowY(spec, k) + 0.03, z, 1.2, 0.04, 0.07, k % 2 ? lav : violet, Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
      }
    }
  }
  aisleLights(LOWER, aisleAngles(LOWER, LOWER_RANGE, 10))
  aisleLights(UPPER, aisleAngles(UPPER, UPPER_RANGE, 12))

  // portal frames (vomitories) at lower-tier aisles in the upper fascia
  const dFrontUp = UPPER.d0 - UPPER.rowDepth / 2
  for (const a of aisleAngles(LOWER, LOWER_RANGE, 10)) {
    const [x, z] = ringPoint(dFrontUp - 0.05, rad(a))
    const [x2, z2] = ringPoint(dFrontUp - 0.05, rad(a) + 0.01)
    const rot = Math.atan2(x2 - x, z2 - z) + Math.PI / 2
    b.box(x, WALKWAY_Y + 1.65, z, 3.4, 0.08, 0.12, gold, rot)
  }
  // facade vertical washes
  for (let a = -180 + 3.75; a < 180; a += 7.5) {
    const [x, z] = ringPoint(WALL_OUTER_D + 0.12, rad(a))
    const [x2, z2] = ringPoint(WALL_OUTER_D + 0.12, rad(a) + 0.01)
    b.box(x, WALL_TOP / 2, z, 0.16, WALL_TOP - 1, 0.1, silver.clone().multiplyScalar(0.45), Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
  }
  // entrance portals: glowing glass
  for (const a of ENTRANCES) {
    const [x, z] = ringPoint(WALL_OUTER_D + 0.2, rad(a))
    const [x2, z2] = ringPoint(WALL_OUTER_D + 0.2, rad(a) + 0.01)
    const rot = Math.atan2(x2 - x, z2 - z) + Math.PI / 2
    b.box(x, 4.2, z, 14, 8.4, 0.2, lav.clone().multiplyScalar(0.55), rot)
    const [fx, fz] = ringPoint(WALL_OUTER_D + 0.32, rad(a))
    b.box(fx, 8.7, fz, 14.6, 0.2, 0.2, violet, rot)
  }
  // stage-wings guide lights along floor ellipse edge
  for (let a = -180; a < 180; a += 3) {
    const [x, z] = ringPoint(-0.2, rad(a))
    const [x2, z2] = ringPoint(-0.2, rad(a) + 0.01)
    b.box(x, 0.03, z, 1.4, 0.04, 0.12, violet.clone().multiplyScalar(0.6), Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
  }
  return b.build()
}

/** Animated LED ribbons: geometry with uv.x = angular parameter. */
export function buildRibbon(d: number, y0: number, y1: number, range: [number, number] = [-180, 180], seg = 180) {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const phi = rad(range[0] + t * (range[1] - range[0]))
    const [x, z] = ringPoint(d, phi)
    pos.push(x, y0, z, x, y1, z)
    uv.push(t, 0, t, 1)
    if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/** Plaza ground ring with path lines. */
export function buildGround() {
  const b = new GeoBuilder()
  const ring = Array.from({ length: 145 }, (_, i) => rad(-180 + (i * 360) / 144))
  b.strip(ring.map((p) => p3(WALL_OUTER_D, p, 0.01)), ring.map((p) => p3(WALL_OUTER_D + 38, p, 0.01)), '#15151f')
  b.strip(ring.map((p) => p3(WALL_OUTER_D + 38, p, 0.012)), ring.map((p) => p3(WALL_OUTER_D + 39, p, 0.012)), new THREE.Color('#8B5CF6').multiplyScalar(1.4))
  for (const a of ENTRANCES) {
    const [x1, z1] = ringPoint(WALL_OUTER_D + 6, rad(a))
    const [x2, z2] = ringPoint(WALL_OUTER_D + 140, rad(a))
    const dx = x2 - x1, dz = z2 - z1
    const len = Math.hypot(dx, dz)
    b.box((x1 + x2) / 2, 0.02, (z1 + z2) / 2, 9, 0.02, len, '#1b1b27', Math.atan2(dx, dz))
    b.box((x1 + x2) / 2, 0.03, (z1 + z2) / 2, 0.15, 0.02, len, new THREE.Color('#C4B5FD').multiplyScalar(1.0), Math.atan2(dx, dz))
  }
  return b.build()
}

export const FLOOR_ELLIPSE = { rx: FLOOR_RX, rz: FLOOR_RZ }
