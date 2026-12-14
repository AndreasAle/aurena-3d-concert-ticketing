import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GeoBuilder, textTexture } from '../../utils/geo'
import { STAGE } from '../../engines/arenaSpec'
import { useApp } from '../../store/useApp'
import { QUALITY } from '../../utils/quality'

const WALL_Z = STAGE.backZ + 0.6

const ledVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`
const ledFrag = /* glsl */ `
uniform float uTime; uniform sampler2D uMap; uniform float uGain; uniform float uCalm;
varying vec2 vUv;
vec3 pal(float t){ return mix(vec3(0.20,0.10,0.55), vec3(0.78,0.65,1.0), 0.5+0.5*sin(6.2831*(t+vec3(0.0,0.08,0.18)))); }
void main(){
  vec2 uv = vUv; vec2 c = uv - vec2(0.5,0.46);
  float t = uTime * (0.35 + 0.25*uCalm);
  float rings = 0.5+0.5*sin(length(c*vec2(1.7,1.0))*26.0 - t*5.0);
  float rays = 0.5+0.5*sin(atan(c.y,c.x)*14.0 + t*2.0);
  float bars = smoothstep(0.55,0.95,0.5+0.5*sin(uv.x*70.0 + sin(uv.y*6.0+t*3.0)*2.0));
  vec3 col = pal(length(c)*0.8 - t*0.25) * (0.18 + 0.45*rings*rays);
  col += vec3(0.55,0.4,1.0) * bars * 0.12 * smoothstep(0.1,0.9,uv.y);
  col *= 0.8 + 0.2*sin(uv.y*220.0); // pixel-row structure
  float txt = texture2D(uMap, uv).a;
  float glow = texture2D(uMap, uv + vec2(0.0,0.004)).a;
  col = mix(col, vec3(0.88,0.9,1.0)*1.6, txt);
  col += vec3(0.55,0.4,1.0) * glow * 0.4;
  gl_FragColor = vec4(col*uGain, 1.0);
}`

function LedWall({ w, h, pos, rot = 0, text, curve = 0, textSize = 150, gain = 1 }: { w: number; h: number; pos: [number, number, number]; rot?: number; text: string; curve?: number; textSize?: number; gain?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const tex = useMemo(() => textTexture(text, { w: 2048, h: 512, size: textSize * 2, spacing: 30, weight: 800 }), [text, textSize])
  const geo = useMemo(() => {
    if (!curve) return new THREE.PlaneGeometry(w, h, 1, 1)
    const R = curve
    const g = new THREE.CylinderGeometry(R, R, h, 48, 1, true, Math.PI - w / R / 2, w / R)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)) // un-mirror when viewed from inside
    return g
  }, [w, h, curve])
  useFrame((s) => { if (mat.current) mat.current.uniforms.uTime.value = s.clock.elapsedTime })
  const reduced = useApp((s) => s.reducedEffects)
  useEffect(() => { if (mat.current) mat.current.uniforms.uCalm.value = reduced ? 0 : 1 }, [reduced])
  return (
    <mesh geometry={geo} position={pos} rotation={[0, rot, 0]}>
      <shaderMaterial ref={mat} vertexShader={ledVert} fragmentShader={ledFrag} side={THREE.DoubleSide} toneMapped={false}
        uniforms={{ uTime: { value: 0 }, uMap: { value: tex }, uGain: { value: gain }, uCalm: { value: 1 } }} />
    </mesh>
  )
}

const HEADS = 20
const beamVert = /* glsl */ `
varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);} `
const beamFrag = /* glsl */ `
uniform float uOpacity; varying vec2 vUv;
void main(){ float f = pow(1.0 - vUv.y, 1.6); float e = 1.0; gl_FragColor = vec4(vec3(0.62,0.48,1.0)*1.1, f*e*uOpacity); }`

function MovingHeads() {
  const quality = useApp((s) => s.quality)
  const reduced = useApp((s) => s.reducedEffects)
  const beams = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null)
  const setup = useMemo(() => {
    const arr: { x: number; y: number; z: number; ph: number }[] = []
    for (let i = 0; i < HEADS; i++) {
      const row = i % 2
      const x = -15 + ((i >> 1) * 30) / (HEADS / 2 - 1)
      arr.push({ x, y: row ? 16.2 : 14.6, z: row ? -33.2 : -40, ph: i * 0.7 })
    }
    return arr
  }, [])
  const m = useMemo(() => new THREE.Object3D(), [])
  const hm = useMemo(() => new THREE.Object3D(), [])
  const beamGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(2.4, 52, 14, 1, true)
    g.translate(0, -26, 0) // apex at origin pointing down
    const uv = g.attributes.uv
    // remap: uv.y: 1 apex .. 0 base -> make 0 at apex
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
    return g
  }, [])
  useFrame((s) => {
    const t = s.clock.elapsedTime * (reduced ? 0.15 : 1)
    if (!beams.current || !heads.current) return
    setup.forEach((h, i) => {
      const pan = Math.sin(t * 0.6 + h.ph) * 0.9
      const tilt = 0.55 + Math.sin(t * 0.45 + h.ph * 1.7) * 0.35
      m.position.set(h.x, h.y - 0.4, h.z)
      m.rotation.set(0, 0, 0)
      m.rotateY(pan * (i % 2 ? 1 : -1))
      m.rotateX(-(0.3 + tilt * 0.9))
      m.updateMatrix()
      beams.current!.setMatrixAt(i, m.matrix)
      hm.position.set(h.x, h.y - 0.4, h.z)
      hm.rotation.copy(m.rotation)
      hm.updateMatrix()
      heads.current!.setMatrixAt(i, hm.matrix)
    })
    beams.current.instanceMatrix.needsUpdate = true
    heads.current.instanceMatrix.needsUpdate = true
  })
  const beamsOn = QUALITY[quality].beams
  return (
    <group>
      <instancedMesh ref={heads} args={[undefined, undefined, HEADS]} frustumCulled={false}>
        <cylinderGeometry args={[0.35, 0.5, 0.9, 10]} />
        <meshStandardMaterial color="#1b1c27" metalness={0.8} roughness={0.35} emissive="#8B5CF6" emissiveIntensity={0.4} />
      </instancedMesh>
      {beamsOn && (
        <instancedMesh ref={beams} args={[beamGeo, undefined, HEADS]} frustumCulled={false} renderOrder={5}>
          <shaderMaterial vertexShader={beamVert} fragmentShader={beamFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide}
            uniforms={{ uOpacity: { value: reduced ? 0.05 : 0.11 } }} toneMapped={false} />
        </instancedMesh>
      )}
    </group>
  )
}

export function StageRig() {
  const { deck, cx, cz, width, depth } = STAGE
  const geo = useMemo(() => {
    const b = new GeoBuilder()
    // modular deck platforms
    b.box(cx, deck / 2, cz, width, deck, depth, '#171822')
    b.box(cx, deck + 0.05, cz + depth / 2 - 0.2, width, 0.1, 0.4, '#2a2c3d')
    b.box(cx, deck + 0.6, cz - 3.5, 12, 1.2, 6, '#1d1e2b')
    b.box(-12.5, deck + 0.5, cz - 2.5, 8, 1.0, 7, '#1d1e2b')
    b.box(12.5, deck + 0.5, cz - 2.5, 8, 1.0, 7, '#1d1e2b')
    // stage steps
    for (let i = 0; i < 4; i++) b.box(-9, 0.2 + i * 0.35, STAGE.frontZ + 1.6 - i * 0.5, 3, 0.4, 0.5, '#242637')
    // front barrier
    b.box(0, 0.6, STAGE.frontZ + 3.2, 40, 1.2, 0.16, '#0f1018')
    // side truss towers
    const tower = (x: number, z: number) => {
      const h = STAGE.wallHeight + 1.4
      const s = 0.55
      const corners: [number, number][] = [[-s, -s], [s, -s], [s, s], [-s, s]]
      corners.forEach(([dx, dz]) => b.tube([x + dx, 0, z + dz], [x + dx, h, z + dz], 0.07, '#5a5e72'))
      for (let y = 0; y < h; y += 1.4) {
        b.tube([x - s, y, z - s], [x + s, y + 1.4, z - s], 0.04, '#5a5e72')
        b.tube([x - s, y, z + s], [x + s, y + 1.4, z + s], 0.04, '#5a5e72')
      }
    }
    for (const x of [-20, 20]) for (const z of [-33.2, -43.6]) tower(x, z)
    // lighting trusses (box truss)
    const truss = (y: number, z: number, x0: number, x1: number) => {
      const s = 0.45
      for (const dy of [-s, s]) for (const dz of [-s, s]) b.tube([x0, y + dy, z + dz], [x1, y + dy, z + dz], 0.07, '#6a6e84')
      for (let x = x0; x < x1; x += 1.1) {
        b.tube([x, y - s, z - s], [x + 0.55, y + s, z - s], 0.035, '#6a6e84')
        b.tube([x + 0.55, y + s, z - s], [x + 1.1, y - s, z - s], 0.035, '#6a6e84')
        b.tube([x, y - s, z + s], [x + 0.55, y + s, z + s], 0.035, '#6a6e84')
      }
    }
    truss(16.6, -33.2, -20, 20)
    truss(15.0, -40, -20, 20)
    truss(17.6, -43.6, -20, 20)
    // side trusses connecting front/back
    for (const x of [-20, 20]) b.tube([x, 17.2, -33.2], [x, 17.6, -43.6], 0.1, '#5a5e72')
    b.box(0, 18.9, -39, 42, 0.5, 13.5, '#10111a')
    // speaker line arrays
    for (const sx of [-24.5, 24.5]) {
      for (let i = 0; i < 12; i++) {
        const y = 17.2 - i * 0.82
        b.box(sx, y, -33.0, 1.7, 0.78, 1.1, '#0c0d14', (sx > 0 ? -1 : 1) * (0.12 + i * 0.012))
        b.box(sx, y, -32.45, 1.5, 0.5, 0.06, '#2a2c3a', (sx > 0 ? -1 : 1) * (0.12 + i * 0.012))
      }
      b.tube([sx, 18.4, -33], [sx, 17.6, -33], 0.05, '#7a7e94')
    }
    // ground stacks / subs
    for (const sx of [-20, -17.5, 17.5, 20]) for (let j = 0; j < 2; j++) b.box(sx, 0.7 + j * 1.45, STAGE.frontZ + 1.1, 2.0, 1.4, 1.3, '#0b0c12')
    // front-of-house console + tower
    b.box(0, 0.7, 7, 9, 1.4, 5, '#12131d')
    b.box(0, 1.5, 7, 7.5, 0.15, 3.5, '#262838')
    return b.build()
  }, [cx, cz, width, depth, deck])

  const glow = useMemo(() => {
    const b = new GeoBuilder()
    const v = new THREE.Color('#8B5CF6').multiplyScalar(2.6)
    const l = new THREE.Color('#C4B5FD').multiplyScalar(2.0)
    // LED edge strips on deck & trusses
    b.box(0, deck + 0.02, STAGE.frontZ + 0.05, width, 0.06, 0.12, v)
    b.box(0, 0.8, STAGE.frontZ + 0.02, width, 0.08, 0.04, l)
    for (const [y, z] of [[16.6, -33.2], [15.0, -40], [17.6, -43.6]] as const) b.box(0, y - 0.55, z + 0.5, 40, 0.06, 0.06, l)
    for (const x of [-20, 20]) for (let y = 1; y < 17; y += 1.6) b.box(x, y, -33.8, 0.12, 0.8, 0.05, v)
    return b.build()
  }, [deck, width])

  return (
    <group>
      <mesh geometry={geo}><meshStandardMaterial vertexColors metalness={0.6} roughness={0.45} /></mesh>
      <mesh geometry={glow}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      {/* main LED backdrop: curved */}
      <LedWall w={30} h={13} pos={[0, 9.2, WALL_Z + 40]} curve={40} text="AFTERLIGHT" textSize={150} />
      {/* IMAG side screens */}
      <LedWall w={7} h={10.5} pos={[-26, 11, -35]} rot={0.38} text="LIVE" textSize={120} gain={0.9} />
      <LedWall w={7} h={10.5} pos={[26, 11, -35]} rot={-0.38} text="LIVE" textSize={120} gain={0.9} />
      <MovingHeads />
      <mesh position={[0, 0.001, WALL_Z]} visible={false}><planeGeometry args={[1, 1]} /></mesh>
    </group>
  )
}
