import { generateInventory } from '../engines/seatingGenerator'

/** The one authoritative seat model. 3D instances, 2D map, booking and camera previews all read from it. */
export const INVENTORY = generateInventory()
export const SEATS = INVENTORY.seats
export const SECTIONS = INVENTORY.sections
export const getSeat = (id: string) => INVENTORY.seatById.get(id)
export const getSection = (id: string) => INVENTORY.sectionById.get(id)
