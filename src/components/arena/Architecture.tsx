import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { buildConcrete, buildGlow, buildGround, buildMetal, buildRibbon, ENTRANCES, aisleAngles, LOWER_RANGE } from './architecture/bowl'
import { FLOOR_BLOCKS, FLOOR_RX, FLOOR_RZ, LOWER, RIM, UPPER, WALKWAY_Y, WALL_INNER_D, WALL_OUTER_D, ringPoint } from '../../engines/arenaSpec'
import { mulberry32 } from '../../engines/rng'
import { GeoBuilder, textTexture } from '../../utils/geo'
import { useApp } from '../../store/useApp'

const ribbonVert = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `
const ribbonFrag = /* glsl */ `
uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform float uGain; uniform float uSpeed; varying vec2 vUv;
void main(){
  float w = 0.5+0.5*sin(vUv.x*6.2831*6.0 - uTime*uSpeed);
  float edge = smoothstep(0.0,0.25,vUv.y)*smoothstep(1.0,0.75,vUv.y);
  vec3 c = mix(uA,uB,w) * (0.55+0.9*w) * edge * uGain;
  gl_FragColor = vec4(c,1.0);
}`

function Ribbon({ d, y0, y1, range, a = '#8B5CF6', b = '#C4B5FD', gain = 1.6, speed = 0.8 }: { d: number; y0: number; y1: number; range?: [number, number]; a?: string; b?: string; gain?: number; speed?: number }) {
  const geo = useMemo(() => buildRibbon(d, y0, y1, range), [d, y0, y1, range])
  const mat = useRef<THREE.ShaderMaterial>(null)
  const reduced = useApp((s) => s.reducedEffects)
  useFrame((s) => { if (mat.current) mat.current.uniforms.uTime.value = reduced ? 0 : s.clock.elapsedTime })
  return (
    <mesh geometry={geo}>
      <shaderMaterial ref={mat} vertexShader={ribbonVert} fragmentShader={ribbonFrag} side={THREE.DoubleSide} toneMapped={false}
        uniforms={{ uTime: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uGain: { value: gain }, uSpeed: { value: speed } }} />
    </mesh>
  )
}

/** Floor decks under seated floor blocks (raked temporary decking). */
function floorDecks() {
  const b = new GeoBuilder()
  for (const [key, col] of [['vip', '#2a2330'], ['premium', '#1c1b2c']] as const) {
    const blk = FLOOR_BLOCKS[key]
    for (let i = 0; i < 3; i++) {
      const x0 = blk.xs[i] + 0.25, x1 = blk.xs[i + 1] - 0.25
      for (let r = 0; r < blk.rows; r++) {
        const z = blk.z0 + r * blk.rowDepth
        const h = r * blk.rise
        b.box((x0 + x1) / 2, h / 2 - 0.0 + 0.02, z, x1 - x0, Math.max(h, 0.04), blk.rowDepth, col)
      }
    }
  }
  return b.build()
}

function City() {
  const { boxes, windows } = useMemo(() => {
    const rnd = mulberry32(7)
    const boxes: THREE.Matrix4[] = []
    const windows: THREE.Matrix4[] = []
    const m = new THREE.Matrix4()
    for (let i = 0; i < 260; i++) {
      const a = rnd() * Math.PI * 2
      const r = 330 + rnd() * 240
      const w = 10 + rnd() * 26, h = 14 + Math.pow(rnd(), 2) * 120, dd = 10 + rnd() * 26
      const x = Math.sin(a) * r, z = Math.cos(a) * r
      m.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 3, 0)), new THREE.Vector3(w, h, dd))
      boxes.push(m.clone())
      for (let k = 0; k < 4; k++) {
        const wy = 4 + rnd() * (h - 6)
        m.compose(new THREE.Vector3(x + (rnd() - 0.5) * w * 0.8, wy, z + (rnd() - 0.5) * dd * 0.8), new THREE.Quaternion(), new THREE.Vector3(1.6, 1.0, 1.6))
        windows.push(m.clone())
      }
    }
    return { boxes, windows }
  }, [])
  const init = (r: THREE.InstancedMesh | null, arr: THREE.Matrix4[]) => { if (r) { arr.forEach((m, i) => r.setMatrixAt(i, m)); r.instanceMatrix.needsUpdate = true } }
  return (
    <group>
      <instancedMesh ref={(r) => init(r, boxes)} args={[undefined, undefined, boxes.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#0b0d18" fog />
      </instancedMesh>
      <instancedMesh ref={(r) => init(r, windows)} args={[undefined, undefined, windows.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={new THREE.Color('#9fb0ff').multiplyScalar(1.2)} toneMapped={false} fog />
      </instancedMesh>
    </group>
  )
}

function LightPoles() {
  const geo = useMemo(() => {
    const b = new GeoBuilder()
    for (let a = -180; a < 180; a += 8) {
      const [x, z] = ringPoint(WALL_OUTER_D + 36, (a * Math.PI) / 180)
      b.tube([x, 0, z], [x, 13, z], 0.12, '#262838')
      b.box(x, 13.2, z, 0.7, 0.18, 0.7, new THREE.Color('#E7E1FF').multiplyScalar(2.4))
    }
    return b.build()
  }, [])
  return <mesh geometry={geo}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
}

function EntranceSigns() {
  const tex = useMemo(() => textTexture('AURENA', { w: 1024, h: 256, size: 170, spacing: 40, color: '#EDEBFF' }), [])
  return (
    <group>
      {ENTRANCES.map((a) => {
        const [x, z] = ringPoint(WALL_OUTER_D + 0.3, (a * Math.PI) / 180)
        const out = Math.atan2(x, z) // face outward
        return (
          <mesh key={a} position={[x * 1.0, 15.5, z * 1.0]} rotation={[0, out, 0]}>
            <planeGeometry args={[14, 3.5]} />
            <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} />
          </mesh>
        )
      })}
    </group>
  )
}

export function Architecture() {
  const concrete = useMemo(buildConcrete, [])
  const metal = useMemo(buildMetal, [])
  const glow = useMemo(buildGlow, [])
  const ground = useMemo(buildGround, [])
  const decks = useMemo(floorDecks, [])

  return (
    <group>
      {/* inner floor + glossy performance floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} scale={[WALL_INNER_D + FLOOR_RX, WALL_INNER_D + FLOOR_RZ, 1]}>
        <circleGeometry args={[1, 64]} /><meshStandardMaterial color="#0c0c14" roughness={0.9} metalness={0} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} scale={[FLOOR_RX, FLOOR_RZ, 1]}>
        <circleGeometry args={[1, 96]} /><meshStandardMaterial color="#10101c" roughness={0.28} metalness={0.35} envMapIntensity={0.8} />
      </mesh>
      <mesh geometry={decks}><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
      <mesh geometry={concrete}><meshStandardMaterial vertexColors roughness={0.88} metalness={0.04} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={metal}><meshStandardMaterial vertexColors roughness={0.38} metalness={0.85} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={glow}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <mesh geometry={ground}><meshStandardMaterial vertexColors roughness={0.9} /></mesh>
      {/* animated LED ribbons */}
      <Ribbon d={LOWER.d0 - 0.75} y0={1.1} y1={1.32} range={[-130, 130]} />
      <Ribbon d={UPPER.d0 - 0.6} y0={WALKWAY_Y + 2.7} y1={WALKWAY_Y + 3.3} range={[-135, 135]} a="#6D3FE0" b="#D4AF76" gain={1.4} speed={-0.6} />
      <Ribbon d={RIM.d0 - 0.05} y0={RIM.y0 - 0.12} y1={RIM.y0 + 0.2} a="#8B5CF6" b="#DCE2EC" gain={1.8} />
      <Ribbon d={WALL_OUTER_D + 0.14} y0={9} y1={9.6} a="#8B5CF6" b="#C4B5FD" gain={1.1} speed={0.4} />
      <Ribbon d={WALL_OUTER_D + 0.14} y0={19.8} y1={20.4} a="#C4B5FD" b="#8B5CF6" gain={1.1} speed={-0.4} />
      <EntranceSigns />
      <LightPoles />
      <City />
      {/* dark portal openings (access tunnels) */}
      <Portals />
      <FloorTrim />
    </group>
  )
}

function Portals() {
  const geo = useMemo(() => {
    const b = new GeoBuilder()
    const dFront = UPPER.d0 - UPPER.rowDepth / 2 - 0.04
    for (const a of aisleAngles(LOWER, LOWER_RANGE, 10)) {
      const [x, z] = ringPoint(dFront, (a * Math.PI) / 180)
      const [x2, z2] = ringPoint(dFront, (a * Math.PI) / 180 + 0.01)
      b.box(x, WALKWAY_Y + 1.45, z, 3.0, 2.9, 0.06, '#000000', Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
    }
    // entrance portal depth
    for (const a of ENTRANCES) {
      const [x, z] = ringPoint(WALL_OUTER_D + 0.45, (a * Math.PI) / 180)
      const [x2, z2] = ringPoint(WALL_OUTER_D + 0.45, (a * Math.PI) / 180 + 0.01)
      b.box(x, 2.2, z, 5, 4.4, 0.05, '#020205', Math.atan2(x2 - x, z2 - z) + Math.PI / 2)
    }
    return b.build()
  }, [])
  return <mesh geometry={geo}><meshBasicMaterial color="#000" /></mesh>
}

function FloorTrim() {
  return (
    <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[FLOOR_RX - 0.4, FLOOR_RZ - 0.4, 1]}>
      <ringGeometry args={[0.992, 1, 128]} />
      <meshBasicMaterial color={new THREE.Color('#8B5CF6').multiplyScalar(1.7)} toneMapped={false} />
    </mesh>
  )
}
