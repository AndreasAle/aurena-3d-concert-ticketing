import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Line } from '@react-three/drei'
import { SECTIONS } from '../../data/inventory'
import { CATEGORIES } from '../../data/categories'
import { useApp } from '../../store/useApp'
import { sceneRefs } from './registry'
import { ringPoint, ringSpeed, tierRowD, tierRowY, LOWER, UPPER } from '../../engines/arenaSpec'
import type { Section } from '../../types'
import { textTexture } from '../../utils/geo'

const rad = (d: number) => (d * Math.PI) / 180
const AISLE_HALF = 0.85

/** Surface patch following the rows of a section. `lift` raises it above the treads. */
function sectionPatch(sec: Section, lift: number): THREE.BufferGeometry {
  const pos: number[] = []
  const idx: number[] = []
  if (sec.tier === 'floor') {
    const [x0, z0] = sec.footprint[0]
    const [x1, , ] = sec.footprint[1]
    const zEnd = sec.footprint[2][1]
    const ymax = sec.rowHeights[sec.rowHeights.length - 1]
    const verts = [[x0, z0, 0], [x1, z0, 0], [x1, zEnd, ymax], [x0, zEnd, ymax]]
    for (const [x, z, y] of verts) pos.push(x, y + lift, z)
    idx.push(0, 2, 1, 0, 3, 2)
  } else {
    const spec = sec.tier === 'lower' ? LOWER : UPPER
    const phi0 = rad(sec.phiRange[0]), phi1 = rad(sec.phiRange[1])
    const N = 12
    let base = 0
    for (let k = 0; k < sec.rows; k++) {
      const d0 = tierRowD(spec, k) - spec.rowDepth / 2
      const d1 = tierRowD(spec, k) + spec.rowDepth / 2
      const y = tierRowY(spec, k) + lift
      const mid = (phi0 + phi1) / 2
      const a = phi0 + AISLE_HALF / ringSpeed(d0, mid)
      const b = phi1 - AISLE_HALF / ringSpeed(d0, mid)
      for (let i = 0; i <= N; i++) {
        const ph = a + ((b - a) * i) / N
        const [x0, z0] = ringPoint(d0, ph)
        const [x1, z1] = ringPoint(d1, ph)
        pos.push(x0, y, z0, x1, y, z1)
        if (i < N) { const v = base + i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2) }
      }
      base += (N + 1) * 2
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  return g
}

export function SectionLayer() {
  const hover = useApp((s) => s.hoverSectionId)
  const active = useApp((s) => s.sectionId)
  const cam = useApp((s) => s.cam)
  const hitGroup = useRef<THREE.Group>(null)

  const hits = useMemo(() => SECTIONS.map((s) => ({ sec: s, geo: sectionPatch(s, 1.0) })), [])
  const marks = useMemo(() => SECTIONS.map((s) => ({ sec: s, geo: sectionPatch(s, 0.07) })), [])
  useEffect(() => { sceneRefs.hit = hitGroup.current; return () => { sceneRefs.hit = null } }, [])

  const showLabels = cam === 'ARENA_OVERVIEW' || cam === 'RETURN_TO_OVERVIEW' || cam === 'INTRO'

  return (
    <group>
      <group ref={hitGroup} visible={false}>
        {hits.map(({ sec, geo }) => (
          <mesh key={sec.id} geometry={geo} userData={{ sectionId: sec.id }}>
            <meshBasicMaterial side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      {marks.map(({ sec, geo }) => {
        const isHover = hover === sec.id
        const isActive = active === sec.id && cam !== 'ARENA_OVERVIEW' && cam !== 'INTRO' && cam !== 'RETURN_TO_OVERVIEW'
        if (!isHover && !isActive) return null
        const col = new THREE.Color(CATEGORIES[sec.category].color)
        return (
          <mesh key={sec.id} geometry={geo} renderOrder={3}>
            <meshBasicMaterial color={col.clone().multiplyScalar(isHover ? 1.6 : 1.0)} transparent opacity={isHover ? 0.34 : 0.12} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} blending={THREE.AdditiveBlending} />
          </mesh>
        )
      })}
      {(hover || (active && cam !== 'ARENA_OVERVIEW')) && <Outline id={hover ?? active!} />}
      {showLabels && SECTIONS.map((s) => <Label key={s.id} sec={s} />)}
    </group>
  )
}

function Outline({ id }: { id: string }) {
  const sec = SECTIONS.find((s) => s.id === id)!
  const pts = useMemo(() => {
    // trace the footprint following real row heights
    const out: [number, number, number][] = []
    if (sec.tier === 'floor') {
      const f = sec.footprint
      const top = sec.rowHeights[sec.rowHeights.length - 1]
      out.push([f[0][0], 0.2, f[0][1]], [f[1][0], 0.2, f[1][1]], [f[2][0], top + 0.2, f[2][1]], [f[3][0], top + 0.2, f[3][1]], [f[0][0], 0.2, f[0][1]])
    } else {
      const spec = sec.tier === 'lower' ? LOWER : UPPER
      const phi0 = rad(sec.phiRange[0]), phi1 = rad(sec.phiRange[1])
      const mid = (phi0 + phi1) / 2
      const dA = spec.d0 - spec.rowDepth / 2
      const dB = tierRowD(spec, spec.rows - 1) + spec.rowDepth / 2
      const a = phi0 + AISLE_HALF / ringSpeed(dA, mid)
      const b = phi1 - AISLE_HALF / ringSpeed(dA, mid)
      const yA = tierRowY(spec, 0) + 0.12, yB = tierRowY(spec, spec.rows - 1) + 0.12
      for (let i = 0; i <= 12; i++) { const [x, z] = ringPoint(dA, a + ((b - a) * i) / 12); out.push([x, yA, z]) }
      { const [x, z] = ringPoint(dB, b); out.push([x, yB, z]) }
      for (let i = 12; i >= 0; i--) { const [x, z] = ringPoint(dB, a + ((b - a) * i) / 12); out.push([x, yB, z]) }
      { const [x, z] = ringPoint(dA, a); out.push([x, yA, z]) }
    }
    return out
  }, [sec])
  return <Line points={pts} color={CATEGORIES[sec.category].color} lineWidth={2.2} transparent opacity={0.95} depthTest={false} renderOrder={6} />
}

const labelTex = new Map<string, THREE.Texture>()
function Label({ sec }: { sec: Section }) {
  const tex = useMemo(() => {
    let t = labelTex.get(sec.id)
    if (!t) { t = textTexture(sec.id, { w: 256, h: 128, size: 78, spacing: 2, weight: 700, color: '#EDEBFF' }); labelTex.set(sec.id, t) }
    return t
  }, [sec.id])
  const y = sec.tier === 'floor' ? sec.max[1] + 1.2 : sec.center[1] + 2.6
  const ref = useRef<THREE.Sprite>(null)
  return (
    <sprite ref={ref} position={[sec.center[0], y, sec.center[2]]} scale={sec.tier === 'floor' ? [5.2, 2.6, 1] : [6.2, 3.1, 1]} renderOrder={4}>
      <spriteMaterial map={tex} transparent opacity={0.8} depthWrite={false} toneMapped={false} />
    </sprite>
  )
}
