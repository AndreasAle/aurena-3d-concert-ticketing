import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sceneRefs } from './registry'
import { SEATS } from '../../data/inventory'
import { useApp } from '../../store/useApp'
import { permissionsFor } from '../../engines/cameraMachine'
import { director } from '../../engines/director'
import { resolveStatus, isSelectable } from '../../engines/booking'
import { matchesFilter } from '../../engines/seatSelection'

const ray = new THREE.Raycaster()
const ndc = new THREE.Vector2()

/** Exact picking: InstancedMesh raycast -> instanceId -> authoritative Seat record. */
export function pickSeat(camera: THREE.Camera, x: number, y: number, rect: DOMRect): number | null {
  const mesh = sceneRefs.seats
  if (!mesh) return null
  ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  ray.far = 220
  const hits = ray.intersectObject(mesh, false)
  for (const h of hits) if (h.instanceId !== undefined) return h.instanceId
  return null
}

export function pickSection(camera: THREE.Camera, x: number, y: number, rect: DOMRect): string | null {
  const g = sceneRefs.hit
  if (!g) return null
  ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1)
  ray.setFromCamera(ndc, camera)
  ray.far = 400
  const hits = ray.intersectObjects(g.children, false)
  return hits.length ? (hits[0].object.userData.sectionId as string) : null
}

export function Picker() {
  const { camera, gl } = useThree()
  useEffect(() => {
    const el = gl.domElement
    let raf = 0
    let last: PointerEvent | null = null
    let downAt: { x: number; y: number; t: number } | null = null

    const seatPickable = (idx: number) => {
      const st = useApp.getState()
      const seat = SEATS[idx]
      if (!seat || seat.sectionId !== st.sectionId) return null
      const status = resolveStatus(seat, { picked: new Set(st.picked), cart: new Set(Object.keys(st.holds)), purchased: new Set(st.orders.flatMap((o) => o.seatIds)) })
      if (!matchesFilter(seat, st.filters)) return { seat, status: 'filtered' as const }
      return { seat, status }
    }

    const hover = () => {
      raf = 0
      const e = last
      if (!e) return
      const st = useApp.getState()
      const perm = permissionsFor(st.cam)
      const rect = el.getBoundingClientRect()
      if (e.pointerType === 'touch') return
      let seatHover: string | null = null
      let secHover: string | null = null
      if (perm.pickSeat) {
        const idx = pickSeat(camera, e.clientX, e.clientY, rect)
        if (idx !== null) {
          const p = seatPickable(idx)
          if (p) seatHover = p.seat.id
        }
      }
      if (!seatHover && perm.pickSection) secHover = pickSection(camera, e.clientX, e.clientY, rect)
      if (seatHover) secHover = null
      st.setHoverSeat(seatHover)
      st.setHoverSection(secHover && secHover !== st.sectionId ? secHover : secHover && st.cam === 'ARENA_OVERVIEW' ? secHover : null)
      el.style.cursor = seatHover || secHover ? 'pointer' : st.cam === 'SEAT_PREVIEW' ? 'grab' : 'default'
    }
    const move = (e: PointerEvent) => {
      last = e
      if (!raf) raf = requestAnimationFrame(hover)
    }
    const down = (e: PointerEvent) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() } }
    const up = (e: PointerEvent) => {
      const d = downAt
      downAt = null
      if (!d) return
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return // drag, not a click
      const st = useApp.getState()
      const perm = permissionsFor(st.cam)
      const rect = el.getBoundingClientRect()
      if (perm.pickSeat) {
        const idx = pickSeat(camera, e.clientX, e.clientY, rect)
        if (idx !== null) {
          const p = seatPickable(idx)
          if (p) {
            if (p.status === 'filtered') { st.toast('That seat is hidden by your current filters'); return }
            if (!isSelectable(p.status)) { st.toast(`Seat ${p.seat.number}, row ${p.seat.row} is ${p.status} and cannot be selected`); return }
            if (st.holds[p.seat.id]) { st.toast('Already in your booking — open the cart to review'); return }
            // Plain click = jump into the seat (like the reference). Shift/Ctrl/Cmd-click = multi-select only.
            if (e.shiftKey || e.ctrlKey || e.metaKey) { st.togglePick(p.seat.id); return }
            if (!st.picked.includes(p.seat.id)) st.togglePick(p.seat.id)
            director.goSeat(p.seat.id)
            return
          }
        }
      }
      if (perm.pickSection) {
        const id = pickSection(camera, e.clientX, e.clientY, rect)
        if (id && id !== st.sectionId) director.goSection(id)
        else if (id && st.cam === 'ARENA_OVERVIEW') director.goSection(id)
      }
    }
    const leave = () => { useApp.getState().setHoverSeat(null); useApp.getState().setHoverSection(null) }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointerleave', leave)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [camera, gl])
  return null
}
