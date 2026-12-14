import type { Quality } from '../store/useApp'

export interface QualitySettings {
  dpr: [number, number]
  seatDetail: 0 | 1 | 2
  bloom: boolean
  ao: boolean
  multisampling: number
  beams: boolean
  envRes: number
  composer: boolean
  label: string
}

export const QUALITY: Record<Quality, QualitySettings> = {
  low: { dpr: [1, 1], seatDetail: 0, bloom: false, ao: false, multisampling: 0, beams: false, envRes: 64, composer: false, label: 'Low' },
  medium: { dpr: [1, 1.5], seatDetail: 1, bloom: true, ao: false, multisampling: 2, beams: true, envRes: 128, composer: true, label: 'Medium' },
  high: { dpr: [1, 2], seatDetail: 2, bloom: true, ao: true, multisampling: 4, beams: true, envRes: 256, composer: true, label: 'High' },
}

export interface DeviceReport { quality: Quality; reason: string; renderer: string }

/** Heuristic first guess; the user can always override in Settings. */
export function detectQuality(): DeviceReport {
  let renderer = 'unknown'
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    if (gl && ext) renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  } catch { /* ignore */ }
  const software = /swiftshader|llvmpipe|software/i.test(renderer)
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 700
  const cores = navigator.hardwareConcurrency || 4
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8
  if (software) return { quality: 'low', reason: 'software renderer', renderer }
  if (coarse || small) return { quality: 'low', reason: 'touch / small screen', renderer }
  if (cores < 6 || mem < 4) return { quality: 'low', reason: 'limited cores/memory', renderer }
  return { quality: 'medium', reason: 'desktop default', renderer }
}
