import type * as THREE from 'three'

/** Shared handles so the picker/camera can reach scene objects without prop drilling. */
export const sceneRefs: {
  seats: THREE.InstancedMesh | null
  hit: THREE.Group | null
  invalidate: () => void
} = { seats: null, hit: null, invalidate: () => {} }
