import gsap from 'gsap'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useApp } from '../store/useApp'
import { nextState, type CamEvent, type CamState } from './cameraMachine'
import { INTRO_START, OVERVIEW, planPath, seatPose, sectionPose, type Pose } from './cameraPlanner'
import { SECTIONS, getSeat, getSection } from '../data/inventory'
import type { Vec3 } from '../types'

/**
 * Imperative camera director. Owns the GSAP tween, the look-around state for seat previews and the
 * state machine hand-off. A monotonically increasing token makes superseded tweens inert, so rapid
 * clicks can never leave the camera in a half-finished state.
 */
class Director {
  camera: THREE.PerspectiveCamera | null = null
  controls: OrbitControlsImpl | null = null
  private tween: gsap.core.Tween | null = null
  private token = 0
  private reduced = false
  /** look-around offsets for SEAT_PREVIEW (radians, relative to the stage heading) */
  yaw = 0
  pitch = 0
  yawT = 0
  pitchT = 0
  yaw0 = 0
  pitch0 = 0
  eye = new THREE.Vector3()
  lastTransitionMs = 0

  attach(camera: THREE.PerspectiveCamera, controls: OrbitControlsImpl | null) {
    this.camera = camera
    this.controls = controls
  }
  setReduced(v: boolean) { this.reduced = v }

  private dispatch(e: CamEvent): CamState | null {
    const cur = useApp.getState().cam
    const n = nextState(cur, e)
    if (n) useApp.getState().setCam(n)
    return n
  }

  private currentPose(): Pose {
    const cam = this.camera!
    const t = this.controls && this.controls.enabled ? this.controls.target.clone() : cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(10))
    return { pos: cam.position.toArray() as Vec3, target: t.toArray() as Vec3, fov: cam.fov }
  }

  private fly(to: Pose, waypoints: Vec3[], seconds: number, ease: string, done: () => void) {
    const cam = this.camera
    if (!cam) return
    this.tween?.kill()
    const my = ++this.token
    const from = this.currentPose()
    if (this.controls) this.controls.enabled = false
    const pts = [new THREE.Vector3(...from.pos), ...waypoints.slice(1, -1).map((p) => new THREE.Vector3(...p)), new THREE.Vector3(...to.pos)]
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    const tgtFrom = new THREE.Vector3(...from.target)
    const tgtTo = new THREE.Vector3(...to.target)
    const tgt = new THREE.Vector3()
    const p = { t: 0 }
    const dur = this.reduced ? 0.01 : seconds
    this.lastTransitionMs = dur * 1000
    this.tween = gsap.to(p, {
      t: 1,
      duration: dur,
      ease,
      onUpdate: () => {
        if (my !== this.token) return
        curve.getPoint(p.t, cam.position)
        // target leads the position slightly so the camera "looks where it is going"
        tgt.lerpVectors(tgtFrom, tgtTo, gsap.parseEase('power2.out')(Math.min(1, p.t * 1.1)))
        cam.lookAt(tgt)
        cam.fov = from.fov + (to.fov - from.fov) * p.t
        cam.updateProjectionMatrix()
      },
      onComplete: () => {
        if (my !== this.token) return
        cam.position.set(...to.pos)
        cam.fov = to.fov
        cam.updateProjectionMatrix()
        cam.lookAt(...to.target)
        done()
      },
    })
  }

  private enableOrbit(target: Vec3, overview = target === OVERVIEW.target) {
    const c = this.controls
    if (!c || !this.camera) return
    // limits are set imperatively (before update) so they never lag behind React state
    c.minDistance = overview ? 55 : 9
    c.maxDistance = overview ? 190 : 70
    c.minPolarAngle = overview ? 0.35 : 0.3
    c.maxPolarAngle = overview ? 1.22 : 1.5
    c.target.set(...target)
    c.enabled = true
    c.update()
  }

  runIntro() {
    const cam = this.camera
    if (!cam) return
    cam.position.set(...INTRO_START.pos)
    cam.fov = INTRO_START.fov
    cam.lookAt(...INTRO_START.target)
    cam.updateProjectionMatrix()
    useApp.getState().setCam('INTRO')
    if (this.controls) this.controls.enabled = false
    this.fly(OVERVIEW, [INTRO_START.pos, [-70, 62, 150], OVERVIEW.pos], 3.2, 'power2.inOut', () => {
      this.dispatch('INTRO_DONE')
      this.enableOrbit(OVERVIEW.target)
    })
  }

  skipIntro() {
    if (useApp.getState().cam !== 'INTRO') return
    this.fly(OVERVIEW, [], 0.01, 'none', () => { this.dispatch('SKIP_INTRO'); this.enableOrbit(OVERVIEW.target) })
  }

  goOverview() {
    const st = useApp.getState()
    this.dispatch('RESET')
    st.setPreviewSeat(null)
    st.setSection(null)
    const from = this.camera!.position.toArray() as Vec3
    this.fly(OVERVIEW, planPath(from, OVERVIEW.pos), 1.4, 'power3.inOut', () => {
      this.dispatch('ARRIVED')
      this.enableOrbit(OVERVIEW.target)
    })
  }

  goSection(id: string) {
    const sec = getSection(id)
    if (!sec) return
    const st = useApp.getState()
    if (!this.dispatch('SELECT_SECTION')) return
    st.setIntroSeen()
    st.setSection(id)
    st.setPreviewSeat(null)
    const pose = sectionPose(sec)
    const from = this.camera!.position.toArray() as Vec3
    this.fly(pose, planPath(from, pose.pos), 1.3, 'power3.inOut', () => {
      this.dispatch('ARRIVED')
      this.enableOrbit(pose.target, false)
    })
  }

  goSeat(seatId: string) {
    const seat = getSeat(seatId)
    if (!seat) return
    const st = useApp.getState()
    if (!this.dispatch('SELECT_SEAT_PREVIEW')) return
    st.setIntroSeen()
    st.setSection(seat.sectionId)
    st.setPreviewSeat(seatId)
    const pose = seatPose(seat)
    this.yaw0 = pose.yaw0
    this.pitch0 = pose.pitch0
    this.yaw = this.yawT = 0
    this.pitch = this.pitchT = 0
    this.eye.set(...pose.pos)
    if (this.controls) this.controls.enabled = false
    const from = this.camera!.position.toArray() as Vec3
    this.fly(pose, planPath(from, pose.pos, true), 1.6, 'power3.inOut', () => {
      this.dispatch('ARRIVED')
    })
  }

  /** Context-sensitive back: seat preview -> section, section -> overview. */
  back() {
    const st = useApp.getState()
    if (st.cam === 'SEAT_PREVIEW' || st.cam === 'SEAT_TRANSITION') {
      const sec = st.sectionId ? getSection(st.sectionId) : SECTIONS[0]
      if (!sec) return this.goOverview()
      if (!this.dispatch('BACK')) return
      st.setPreviewSeat(null)
      const pose = sectionPose(sec)
      const from = this.camera!.position.toArray() as Vec3
      this.fly(pose, planPath(from, pose.pos), 1.25, 'power3.inOut', () => {
        this.dispatch('ARRIVED')
        this.enableOrbit(pose.target, false)
      })
    } else if (st.cam === 'SECTION_VIEW' || st.cam === 'SECTION_TRANSITION' || st.cam === 'RETURN_TO_SECTION') {
      this.goOverview()
    }
  }

  resetView() {
    const st = useApp.getState()
    if (st.cam === 'SEAT_PREVIEW') { this.yawT = 0; this.pitchT = 0; return }
    if (st.cam === 'ARENA_OVERVIEW' || st.cam === 'SECTION_VIEW') {
      if (st.cam === 'SECTION_VIEW' && st.sectionId) return this.goSection(st.sectionId)
      return this.goOverview()
    }
  }

  look(dyaw: number, dpitch: number) {
    this.yawT = THREE.MathUtils.clamp(this.yawT + dyaw, -1.35, 1.35)
    this.pitchT = THREE.MathUtils.clamp(this.pitchT + dpitch, -0.5, 0.65)
  }

  /** Per-frame: apply look-around while seated. */
  frame() {
    const cam = this.camera
    if (!cam || useApp.getState().cam !== 'SEAT_PREVIEW') return
    this.yaw += (this.yawT - this.yaw) * 0.18
    this.pitch += (this.pitchT - this.pitch) * 0.18
    const yaw = this.yaw0 + this.yaw
    const pitch = THREE.MathUtils.clamp(this.pitch0 + this.pitch, -0.6, 0.9)
    cam.position.copy(this.eye)
    cam.lookAt(this.eye.x + Math.sin(yaw) * Math.cos(pitch), this.eye.y + Math.sin(pitch), this.eye.z + Math.cos(yaw) * Math.cos(pitch))
  }

  kill() { this.tween?.kill(); this.token++ }
}

export const director = new Director()
