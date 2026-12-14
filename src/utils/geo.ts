import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Vec3 } from '../types'

const tmpM = new THREE.Matrix4()
const tmpQ = new THREE.Quaternion()
const tmpS = new THREE.Vector3()
const tmpP = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

/** Collects primitives with baked vertex colours and merges them into one draw call. */
export class GeoBuilder {
  private parts: THREE.BufferGeometry[] = []
  private boxG = new THREE.BoxGeometry(1, 1, 1)
  private cylG = new THREE.CylinderGeometry(1, 1, 1, 6, 1)

  private push(g: THREE.BufferGeometry, m: THREE.Matrix4, color: THREE.ColorRepresentation) {
    const c = g.clone().toNonIndexed()
    c.deleteAttribute('uv')
    c.applyMatrix4(m)
    const col = new THREE.Color(color)
    const n = c.attributes.position.count
    const arr = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b }
    c.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    this.parts.push(c)
  }

  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color: THREE.ColorRepresentation, rotY = 0, rotX = 0) {
    tmpQ.setFromEuler(new THREE.Euler(rotX, rotY, 0, 'YXZ'))
    this.push(this.boxG, tmpM.compose(tmpP.set(cx, cy, cz), tmpQ, tmpS.set(sx, sy, sz)).clone(), color)
  }

  /** Cylinder (tube) between two points. */
  tube(a: Vec3, b: Vec3, r: number, color: THREE.ColorRepresentation) {
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const len = dir.length()
    if (len < 1e-5) return
    tmpQ.setFromUnitVectors(UP, dir.normalize())
    this.push(this.cylG, tmpM.compose(tmpP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), tmpQ, tmpS.set(r, len, r)).clone(), color)
  }

  /** Arbitrary quad strip from two polylines (a[i],b[i]) – the winding is chosen so normals face `up`. */
  strip(a: Vec3[], b: Vec3[], colors: THREE.ColorRepresentation | THREE.ColorRepresentation[], flip = false) {
    const pos: number[] = []
    const col: number[] = []
    const tmp = new THREE.Color()
    for (let i = 0; i < a.length - 1; i++) {
      tmp.set(Array.isArray(colors) ? colors[Math.min(i, colors.length - 1)] : colors)
      const quad = flip ? [a[i], a[i + 1], b[i], a[i + 1], b[i + 1], b[i]] : [a[i], b[i], a[i + 1], a[i + 1], b[i], b[i + 1]]
      for (const p of quad) { pos.push(p[0], p[1], p[2]); col.push(tmp.r, tmp.g, tmp.b) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.computeVertexNormals()
    this.parts.push(g)
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts, false)
    this.parts.forEach((p) => p.dispose())
    this.parts = []
    return g ?? new THREE.BufferGeometry()
  }
}

/** Draws text to a canvas texture (avoids any font download). */
export function textTexture(text: string, opts: { w?: number; h?: number; size?: number; color?: string; bg?: string; weight?: number; spacing?: number } = {}) {
  const { w = 1024, h = 256, size = 150, color = '#DCE2EC', bg = 'rgba(0,0,0,0)', weight = 700, spacing = 12 } = opts
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = bg
  g.fillRect(0, 0, w, h)
  g.fillStyle = color
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `${weight} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`
  ;(g as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`
  g.fillText(text, w / 2 + spacing / 2, h / 2 + size * 0.04)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
