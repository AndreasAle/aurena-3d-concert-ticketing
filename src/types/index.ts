export type Vec3 = [number, number, number]
export type CategoryId = 'VIP' | 'PREMIUM' | 'REGULAR' | 'BALCONY'
export type TierId = 'floor' | 'lower' | 'upper'
/** Status baked into the (deterministic) demo inventory. */
export type BaseStatus = 'available' | 'reserved' | 'sold' | 'held'
/** Status as presented to the user once client state is applied. */
export type SeatStatus = 'available' | 'hovered' | 'selected' | 'reserved' | 'sold' | 'held'

export interface Seat {
  /** Index in the authoritative seat array == InstancedMesh instanceId. */
  index: number
  /** Human-readable unique id, e.g. 104-R07-S12. */
  id: string
  sectionId: string
  tier: TierId
  row: number
  number: number
  category: CategoryId
  price: number
  baseStatus: BaseStatus
  /** Centre of the seat cushion in world metres (y = local seating floor). */
  position: Vec3
  /** Rotation about Y so that local +Z faces the stage. */
  yaw: number
  /** Camera preview position (seated eye height above local floor). */
  eye: Vec3
  accessible: boolean
  /** Straight-line distance (m) from eye to the stage front-centre. */
  distanceToStage: number
  /** Horizontal angle (deg) between stage axis and the line to the stage. */
  offAxisDeg: number
  viewType: string
}

export interface Section {
  id: string
  name: string
  tier: TierId
  category: CategoryId
  /** Seats occupy [seatStart, seatEnd) of the global seat array. */
  seatStart: number
  seatEnd: number
  rows: number
  center: Vec3
  min: Vec3
  max: Vec3
  /** Plan-view footprint polygon (x,z). */
  footprint: [number, number][]
  /** Angular span in degrees measured around the bowl (0 = far end). */
  phiRange: [number, number]
  /** Row rings used by the section: radial offsets + heights. */
  rowOffsets: number[]
  rowHeights: number[]
}

export interface CategoryInfo {
  id: CategoryId
  label: string
  price: number
  color: string
  blurb: string
}
