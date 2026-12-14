import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GeoBuilder } from '../../utils/geo'
import { SEATS, SECTIONS, getSeat } from '../../data/inventory'
import { CATEGORIES } from '../../data/categories'
import { useApp } from '../../store/useApp'
import { QUALITY } from '../../utils/quality'
import { resolveStatus } from '../../engines/booking'
import { matchesFilter } from '../../engines/seatSelection'
import { sceneRefs } from './registry'
import type { Seat } from '../../types'

function buildSeatGeometry(detail: 0 | 1 | 2) {
  const b = new GeoBuilder()
  const frame = '#1a1b24'
  b.box(0, 0.45, 0.02, 0.5, 0.1, 0.46, '#ffffff') // cushion
  b.box(0, 0.86, -0.2, 0.5, 0.62, 0.08, '#ffffff', 0, -0.1) // back
  if (detail >= 1) {
    b.box(0, 0.2, -0.05, 0.1, 0.4, 0.28, frame) // pedestal
    b.box(0, 0.38, 0.02, 0.5, 0.04, 0.46, frame)
  }
  if (detail >= 2) {
    b.box(-0.28, 0.62, 0.0, 0.05, 0.05, 0.4, frame)
    b.box(0.28, 0.62, 0.0, 0.05, 0.05, 0.4, frame)
    b.box(-0.28, 0.5, -0.12, 0.04, 0.24, 0.05, frame)
    b.box(0.28, 0.5, -0.12, 0.04, 0.24, 0.05, frame)
  }
  return b.build()
}

const CAT_COLOR: Record<string, THREE.Color> = Object.fromEntries(
  Object.values(CATEGORIES).map((c) => [c.id, new THREE.Color(c.color)]),
)
const COL = {
  sold: new THREE.Color('#2a2940'),
  reserved: new THREE.Color('#3b3050'),
  held: new THREE.Color('#4d3d2c'),
  selected: new THREE.Color('#FFD27A').multiplyScalar(1.8),
  hovered: new THREE.Color('#EFE6FF').multiplyScalar(1.6),
  filtered: new THREE.Color('#15141d'),
}
const tmpC = new THREE.Color()

export function seatColor(seat: Seat, status: ReturnType<typeof resolveStatus>, match: boolean, dim: number, out = tmpC) {
  if (!match && status !== 'selected') return out.copy(COL.filtered)
  switch (status) {
    case 'sold': out.copy(COL.sold); break
    case 'reserved': out.copy(COL.reserved); break
    case 'held': out.copy(COL.held); break
    case 'selected': out.copy(COL.selected); break
    case 'hovered': out.copy(COL.hovered); break
    default: out.copy(CAT_COLOR[seat.category]).multiplyScalar(0.8)
  }
  if (status !== 'selected' && status !== 'hovered') out.multiplyScalar(dim)
  return out
}

export function Seats() {
  const quality = useApp((s) => s.quality)
  const detail = QUALITY[quality].seatDetail
  const geo = useMemo(() => buildSeatGeometry(detail), [detail])
  const mesh = useRef<THREE.InstancedMesh>(null)

  const filters = useApp((s) => s.filters)
  const picked = useApp((s) => s.picked)
  const holds = useApp((s) => s.holds)
  const orders = useApp((s) => s.orders)
  const hoverSeatId = useApp((s) => s.hoverSeatId)
  const sectionId = useApp((s) => s.sectionId)
  const cam = useApp((s) => s.cam)

  const inSection = cam === 'SECTION_VIEW' || cam === 'SECTION_TRANSITION' || cam === 'SEAT_TRANSITION' || cam === 'SEAT_PREVIEW' || cam === 'RETURN_TO_SECTION'

  // matrices (positions + yaw); hidden when "only available" is on
  const purchased = useMemo(() => new Set(orders.flatMap((o) => o.seatIds)), [orders])
  useLayoutEffect(() => {
    const m = mesh.current
    if (!m) return
    const o = new THREE.Object3D()
    for (const s of SEATS) {
      const hide = filters.onlyAvailable && (s.baseStatus !== 'available' || purchased.has(s.id))
      o.position.set(s.position[0], s.position[1], s.position[2])
      o.rotation.set(0, s.yaw, 0)
      o.scale.setScalar(hide ? 0.0001 : 1)
      o.updateMatrix()
      m.setMatrixAt(s.index, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
    sceneRefs.seats = m
    sceneRefs.invalidate()
    return () => { if (sceneRefs.seats === m) sceneRefs.seats = null }
  }, [geo, filters.onlyAvailable, purchased])

  // colours
  const cartSet = useMemo(() => new Set(Object.keys(holds)), [holds])
  const pickedSet = useMemo(() => new Set(picked), [picked])
  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const ctx = { picked: pickedSet, cart: cartSet, purchased, hoverSeat: hoverSeatId }
    for (const s of SEATS) {
      const st = resolveStatus(s, ctx)
      const match = matchesFilter(s, filters)
      const dim = inSection && s.sectionId !== sectionId ? 0.42 : 1
      m.setColorAt(s.index, seatColor(s, st, match, dim))
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [geo, filters, pickedSet, cartSet, purchased, hoverSeatId, sectionId, inSection])

  return (
    <>
      <instancedMesh ref={mesh} args={[geo, undefined, SEATS.length]} frustumCulled>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.05} />
      </instancedMesh>
      <SeatMarkers />
    </>
  )
}

/** Non-colour cues for the active section: dots = free, X = sold, bar = reserved, ring = held, diamond = selected. */
function SeatMarkers() {
  const sectionId = useApp((s) => s.sectionId)
  const cam = useApp((s) => s.cam)
  const picked = useApp((s) => s.picked)
  const holds = useApp((s) => s.holds)
  const orders = useApp((s) => s.orders)
  const hoverSeatId = useApp((s) => s.hoverSeatId)
  const filters = useApp((s) => s.filters)

  const max = useMemo(() => Math.max(...SECTIONS.map((s) => s.seatEnd - s.seatStart)), [])
  const dots = useRef<THREE.InstancedMesh>(null)
  const xs = useRef<THREE.InstancedMesh>(null)
  const bars = useRef<THREE.InstancedMesh>(null)
  const rings = useRef<THREE.InstancedMesh>(null)
  const dias = useRef<THREE.InstancedMesh>(null)
  const hover = useRef<THREE.Mesh>(null)

  const gDot = useMemo(() => new THREE.CircleGeometry(0.1, 12).rotateX(-Math.PI / 2), [])
  const gBar = useMemo(() => new THREE.BoxGeometry(0.3, 0.02, 0.06), [])
  const gX = useMemo(() => {
    const b = new GeoBuilder()
    b.box(0, 0, 0, 0.32, 0.02, 0.06, '#fff', Math.PI / 4)
    b.box(0, 0, 0, 0.32, 0.02, 0.06, '#fff', -Math.PI / 4)
    return b.build()
  }, [])
  const gRing = useMemo(() => new THREE.TorusGeometry(0.11, 0.025, 6, 14).rotateX(Math.PI / 2), [])
  const gDia = useMemo(() => new THREE.OctahedronGeometry(0.17), [])
  const gHover = useMemo(() => new THREE.TorusGeometry(0.36, 0.035, 8, 24).rotateX(Math.PI / 2), [])

  const visible = cam === 'SECTION_VIEW' || cam === 'SECTION_TRANSITION' || cam === 'SEAT_PREVIEW' || cam === 'SEAT_TRANSITION' || cam === 'RETURN_TO_SECTION'

  useLayoutEffect(() => {
    const sec = SECTIONS.find((s) => s.id === sectionId)
    const meshes = [dots.current, xs.current, bars.current, rings.current, dias.current]
    if (!sec || !visible || meshes.some((m) => !m)) { meshes.forEach((m) => m && (m.count = 0)); return }
    const purchased = new Set(orders.flatMap((o) => o.seatIds))
    const o = new THREE.Object3D()
    const n = [0, 0, 0, 0, 0]
    const place = (i: number, mIdx: number, s: Seat, y: number, rot = s.yaw) => {
      o.position.set(s.position[0], s.position[1] + y, s.position[2])
      o.rotation.set(0, rot, 0)
      o.updateMatrix()
      meshes[mIdx]!.setMatrixAt(i, o.matrix)
    }
    for (let i = sec.seatStart; i < sec.seatEnd; i++) {
      const s = SEATS[i]
      if (filters.onlyAvailable && s.baseStatus !== 'available') continue
      const sel = picked.includes(s.id) || !!holds[s.id]
      if (sel) place(n[4]++, 4, s, 1.55)
      else if (purchased.has(s.id) || s.baseStatus === 'sold') place(n[1]++, 1, s, 0.53)
      else if (s.baseStatus === 'reserved') place(n[2]++, 2, s, 0.53)
      else if (s.baseStatus === 'held') place(n[3]++, 3, s, 0.53)
      else if (matchesFilterLocal(s, filters)) place(n[0]++, 0, s, 0.52)
    }
    meshes.forEach((m, k) => { m!.count = n[k]; m!.instanceMatrix.needsUpdate = true })
  }, [sectionId, visible, picked, holds, orders, filters])

  useLayoutEffect(() => {
    const h = hover.current
    if (!h) return
    const s = hoverSeatId ? getSeat(hoverSeatId) : null
    if (!s || !visible) { h.visible = false; return }
    h.visible = true
    h.position.set(s.position[0], s.position[1] + 0.5, s.position[2])
  }, [hoverSeatId, visible])

  return (
    <group>
      <instancedMesh ref={dots} args={[gDot, undefined, max]} frustumCulled={false}><meshBasicMaterial color={new THREE.Color('#C4B5FD').multiplyScalar(2)} toneMapped={false} /></instancedMesh>
      <instancedMesh ref={xs} args={[gX, undefined, max]} frustumCulled={false}><meshBasicMaterial vertexColors color="#8d8aa8" /></instancedMesh>
      <instancedMesh ref={bars} args={[gBar, undefined, max]} frustumCulled={false}><meshBasicMaterial color="#b58bd6" /></instancedMesh>
      <instancedMesh ref={rings} args={[gRing, undefined, max]} frustumCulled={false}><meshBasicMaterial color="#e0a860" /></instancedMesh>
      <instancedMesh ref={dias} args={[gDia, undefined, max]} frustumCulled={false}><meshBasicMaterial color={new THREE.Color('#FFD27A').multiplyScalar(2.2)} toneMapped={false} /></instancedMesh>
      <mesh ref={hover} geometry={gHover} visible={false}><meshBasicMaterial color={new THREE.Color('#EADFFF').multiplyScalar(2)} toneMapped={false} /></mesh>
    </group>
  )
}

function matchesFilterLocal(s: Seat, f: { categories: string[]; maxPrice: number; accessibleOnly: boolean }) {
  return matchesFilter(s, { ...f, categories: f.categories as never, onlyAvailable: false })
}
