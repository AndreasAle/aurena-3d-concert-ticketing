import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { Architecture } from './Architecture'
import { StageRig } from './StageRig'
import { Seats } from './Seats'
import { SectionLayer } from './SectionLayer'
import { CameraRig } from './CameraRig'
import { Picker } from './Picker'
import { useApp } from '../../store/useApp'
import { QUALITY } from '../../utils/quality'
import { sceneRefs } from './registry'
import { SEATS } from '../../data/inventory'

declare global {
  interface Window { __AURENA__?: Record<string, unknown> }
}

function Lights() {
  const reduced = useApp((s) => s.reducedEffects)
  return (
    <>
      <hemisphereLight args={['#8480e0', '#15152a', 1.0]} />
      <directionalLight position={[40, 90, 70]} intensity={0.9} color="#c9c4ff" />
      <pointLight position={[0, 12, -26]} intensity={reduced ? 900 : 1600} distance={90} decay={2} color="#8B5CF6" />
      <pointLight position={[0, 20, 6]} intensity={900} distance={80} decay={2} color="#C4B5FD" />
      <pointLight position={[-24, 14, -26]} intensity={500} distance={60} decay={2} color="#D4AF76" />
      <pointLight position={[24, 14, -26]} intensity={500} distance={60} decay={2} color="#D4AF76" />
    </>
  )
}

function Stats() {
  const { gl, invalidate, camera } = useThree()
  const frames = useRef({ n: 0, t: performance.now(), fps: 0, worst: 0, last: performance.now() })
  useEffect(() => {
    sceneRefs.invalidate = invalidate
    // test/debug hook: screen position (CSS px) of a seat or section centre
    window.__AURENA__ = {
      ...window.__AURENA__,
      project: (p: [number, number, number]) => {
        const v = new THREE.Vector3(...p).project(camera)
        const r = gl.domElement.getBoundingClientRect()
        return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height, v.z]
      },
    }
  }, [invalidate, camera, gl])
  useFrame(() => {
    const f = frames.current
    const now = performance.now()
    f.worst = Math.max(f.worst, now - f.last)
    f.last = now
    f.n++
    if (now - f.t > 1000) {
      f.fps = (f.n * 1000) / (now - f.t)
      window.__AURENA__ = {
        ...window.__AURENA__,
        fps: Math.round(f.fps * 10) / 10,
        worstFrameMs: Math.round(f.worst),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        seats: SEATS.length,
        camPos: camera.position.toArray().map((v) => Math.round(v * 10) / 10),
        dpr: gl.getPixelRatio(),
      }
      f.n = 0; f.t = now; f.worst = 0
    }
  })
  return null
}

function ToneSwitch({ composer }: { composer: boolean }) {
  const { gl } = useThree()
  useEffect(() => { gl.toneMapping = composer ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.25 }, [gl, composer])
  return null
}

function Fx() {
  const quality = useApp((s) => s.quality)
  const reduced = useApp((s) => s.reducedEffects)
  const cam = useApp((s) => s.cam)
  const q = QUALITY[quality]
  if (!q.composer) return null
  const seat = cam === 'SEAT_PREVIEW'
  return (
    <EffectComposer multisampling={q.multisampling} enableNormalPass={false}>
      {q.ao ? <N8AO aoRadius={3} intensity={2.2} distanceFalloff={1.5} quality="medium" halfRes /> : <></>}
      {q.bloom ? <Bloom mipmapBlur intensity={reduced ? 0.25 : seat ? 0.5 : 0.7} luminanceThreshold={1.0} luminanceSmoothing={0.2} radius={0.7} /> : <></>}
      <Vignette eskil={false} offset={0.25} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

export function Scene() {
  const quality = useApp((s) => s.quality)
  const auto = useApp((s) => s.qualityAuto)
  const setQuality = useApp((s) => s.setQuality)
  const q = QUALITY[quality]
  const dpr = useRef<[number, number]>(q.dpr)
  dpr.current = q.dpr

  return (
    <Canvas
      dpr={q.dpr}
      gl={{ antialias: true, powerPreference: 'high-performance', stencil: false, alpha: false }}
      camera={{ fov: 42, near: 0.5, far: 1600, position: [-150, 38, 190] }}
      style={{ touchAction: 'none' }}
      onCreated={({ gl, scene }) => {
        scene.background = new THREE.Color('#07080D')
        scene.fog = new THREE.FogExp2('#07080D', 0.0042)
        gl.outputColorSpace = THREE.SRGBColorSpace
      }}
    >
      <ToneSwitch composer={q.composer} />
      <PerformanceMonitor
        flipflops={2}
        onDecline={() => { if (auto && quality !== 'low') setQuality(quality === 'high' ? 'medium' : 'low', true) }}
      />
      <Lights />
      <Suspense fallback={null}>
        <Environment resolution={q.envRes} frames={1} environmentIntensity={0.9}>
          <Lightformer form="rect" intensity={2} color="#8B5CF6" position={[0, 10, -30]} scale={[40, 16, 1]} rotation-y={0} />
          <Lightformer form="rect" intensity={1.2} color="#C4B5FD" position={[0, 40, 0]} scale={[60, 60, 1]} rotation-x={Math.PI / 2} />
          <Lightformer form="ring" intensity={1} color="#D4AF76" position={[30, 15, 20]} scale={14} />
        </Environment>
      </Suspense>
      <Architecture />
      <StageRig />
      <Seats />
      <SectionLayer />
      <CameraRig />
      <Picker />
      <Stats />
      <Fx />
    </Canvas>
  )
}
