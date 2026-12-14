import { describe, expect, it } from 'vitest'
import { nextState, permissionsFor } from '../../src/engines/cameraMachine'
import { OVERVIEW, planPath, seatPose, sectionPose } from '../../src/engines/cameraPlanner'
import { isBlocked, pathIsClear, STAGE_FOCUS } from '../../src/engines/arenaSpec'
import { SEATS, SECTIONS } from '../../src/data/inventory'

describe('camera state machine', () => {
  it('follows the intended flow', () => {
    expect(nextState('INTRO', 'INTRO_DONE')).toBe('ARENA_OVERVIEW')
    expect(nextState('ARENA_OVERVIEW', 'SELECT_SECTION')).toBe('SECTION_TRANSITION')
    expect(nextState('SECTION_TRANSITION', 'ARRIVED')).toBe('SECTION_VIEW')
    expect(nextState('SECTION_VIEW', 'SELECT_SEAT_PREVIEW')).toBe('SEAT_TRANSITION')
    expect(nextState('SEAT_TRANSITION', 'ARRIVED')).toBe('SEAT_PREVIEW')
    expect(nextState('SEAT_PREVIEW', 'BACK')).toBe('RETURN_TO_SECTION')
    expect(nextState('RETURN_TO_SECTION', 'ARRIVED')).toBe('SECTION_VIEW')
    expect(nextState('SECTION_VIEW', 'BACK')).toBe('RETURN_TO_OVERVIEW')
    expect(nextState('RETURN_TO_OVERVIEW', 'ARRIVED')).toBe('ARENA_OVERVIEW')
  })
  it('allows interruption by rapid selections', () => {
    expect(nextState('SECTION_TRANSITION', 'SELECT_SECTION')).toBe('SECTION_TRANSITION')
    expect(nextState('SEAT_TRANSITION', 'SELECT_SEAT_PREVIEW')).toBe('SEAT_TRANSITION')
  })
  it('rejects illegal events', () => {
    expect(nextState('ARENA_OVERVIEW', 'ARRIVED')).toBeNull()
    expect(nextState('INTRO', 'SELECT_SECTION')).toBeNull()
  })
  it('disables manual controls during transitions', () => {
    for (const s of ['SECTION_TRANSITION', 'SEAT_TRANSITION', 'RETURN_TO_SECTION', 'RETURN_TO_OVERVIEW', 'INTRO'] as const) {
      expect(permissionsFor(s)).toEqual({ orbit: false, look: false, pickSection: false, pickSeat: false })
    }
    expect(permissionsFor('SECTION_VIEW').pickSeat).toBe(true)
    expect(permissionsFor('SEAT_PREVIEW').look).toBe(true)
  })
})

describe('camera planning', () => {
  it('overview camera is in free space', () => expect(isBlocked(OVERVIEW.pos)).toBe(false))
  it('every section pose is collision free and looks at the section', () => {
    for (const s of SECTIONS) {
      const p = sectionPose(s)
      expect(isBlocked(p.pos, 1)).toBe(false)
      expect(Math.abs(p.target[0] - s.center[0])).toBeLessThan(0.01)
    }
  })
  it('paths overview -> section are clear', () => {
    for (const s of SECTIONS) {
      const path = planPath(OVERVIEW.pos, sectionPose(s).pos)
      expect(pathIsClear(path)).toBe(true)
    }
  })
  it('paths section -> seat eye are clear for a sample of seats', () => {
    for (const s of SEATS.filter((_, i) => i % 97 === 0)) {
      const sec = SECTIONS.find((x) => x.id === s.sectionId)!
      const path = planPath(sectionPose(sec).pos, s.eye, true)
      expect(pathIsClear(path)).toBe(true)
    }
  })
  it('seat previews differ per seat and face the stage', () => {
    const vip = SEATS.find((s) => s.category === 'VIP')!
    const bal = SEATS.find((s) => s.category === 'BALCONY')!
    const a = seatPose(vip), b = seatPose(bal)
    expect(a.pos).not.toEqual(b.pos)
    expect(vip.distanceToStage).toBeLessThan(bal.distanceToStage)
    for (const s of [vip, bal]) {
      const p = seatPose(s)
      const fwd = [Math.sin(p.yaw0), Math.cos(p.yaw0)]
      const toStage = [STAGE_FOCUS[0] - s.eye[0], STAGE_FOCUS[2] - s.eye[2]]
      const l = Math.hypot(...toStage)
      expect(fwd[0] * toStage[0] / l + fwd[1] * toStage[1] / l).toBeGreaterThan(0.999)
    }
  })
})
