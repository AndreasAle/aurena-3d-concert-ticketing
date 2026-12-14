import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { director } from '../../engines/director'
import { isBlocked } from '../../engines/arenaSpec'
import { useApp } from '../../store/useApp'
import { INTRO_START } from '../../engines/cameraPlanner'

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const { camera, gl, size } = useThree()
  const cam = useApp((s) => s.cam)
  const reducedSetting = useApp((s) => s.reducedEffects)
  const lastGood = useRef(new THREE.Vector3())
  const introDone = useRef(false)

  // portrait screens need a wider vertical FOV to keep the arena in view
  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera
    c.aspect = size.width / size.height
    c.updateProjectionMatrix()
  }, [camera, size])

  useEffect(() => {
    const c = camera as THREE.PerspectiveCamera
    director.attach(c, controls.current)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    director.setReduced(mq.matches || reducedSetting)
    const onChange = () => director.setReduced(mq.matches || useApp.getState().reducedEffects)
    mq.addEventListener('change', onChange)
    if (!introDone.current) {
      introDone.current = true
      c.position.set(...INTRO_START.pos)
      if (useApp.getState().introSeen) director.skipIntro()
      else director.runIntro()
    }
    return () => { mq.removeEventListener('change', onChange); director.kill() }
  }, [camera, reducedSetting])

  // pointer look-around in seat preview
  useEffect(() => {
    const el = gl.domElement
    let down: { x: number; y: number } | null = null
    const pd = (e: PointerEvent) => { if (useApp.getState().cam === 'SEAT_PREVIEW') down = { x: e.clientX, y: e.clientY } }
    const pm = (e: PointerEvent) => {
      if (!down) return
      const k = 0.005
      director.look(-(e.clientX - down.x) * k, (e.clientY - down.y) * k * 0.7)
      down = { x: e.clientX, y: e.clientY }
    }
    const pu = () => { down = null }
    const key = (e: KeyboardEvent) => {
      const st = useApp.getState()
      if (st.cam !== 'SEAT_PREVIEW') return
      if (e.key === 'ArrowLeft') director.look(-0.08, 0)
      else if (e.key === 'ArrowRight') director.look(0.08, 0)
      else if (e.key === 'ArrowUp') director.look(0, 0.06)
      else if (e.key === 'ArrowDown') director.look(0, -0.06)
    }
    el.addEventListener('pointerdown', pd)
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    window.addEventListener('keydown', key)
    return () => {
      el.removeEventListener('pointerdown', pd)
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
      window.removeEventListener('keydown', key)
    }
  }, [gl])

  useEffect(() => { (camera as THREE.PerspectiveCamera).near = cam === 'SEAT_PREVIEW' || cam === 'SEAT_TRANSITION' ? 0.12 : 0.5; camera.updateProjectionMatrix() }, [cam, camera])

  useFrame(() => {
    director.frame()
    const c = controls.current
    const st = useApp.getState().cam
    if (!c || !c.enabled) return
    // clamp target so the arena can never leave the viewport
    const t = c.target
    const lim = st === 'ARENA_OVERVIEW' ? 22 : 40
    t.x = THREE.MathUtils.clamp(t.x, -lim, lim)
    t.z = THREE.MathUtils.clamp(t.z, -lim - 10, lim)
    t.y = THREE.MathUtils.clamp(t.y, 0, 18)
    // collision: never let the orbit camera enter walls, roof or seating
    if (isBlocked(camera.position.toArray() as [number, number, number], 0.7)) {
      camera.position.copy(lastGood.current)
      c.update()
    } else lastGood.current.copy(camera.position)
  })

  return (
    <OrbitControls ref={controls} makeDefault enabled={false} enableDamping dampingFactor={0.08} rotateSpeed={0.55} zoomSpeed={0.7} enablePan={false} />
  )
}
