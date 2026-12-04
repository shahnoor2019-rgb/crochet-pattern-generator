import { profileOf, radiusAtHeight } from './customShape'
import { kindInfo, profile } from './library'
import type { Look } from './library'
import { FLAT, outDepth } from './surface'
import type { Placement } from './surface'
import type { BuilderPart } from './types'

// The 3D solid each part is drawn as in the preview, in the part's own frame (before it's
// turned and moved into place): x right, y up, z toward you, centered on the part.
// Kept free of three.js so templates can use it without loading the 3D code.

export type Vec = [number, number, number]

// ---------- Round (lathe) shapes ----------

const LATHES: Look[] = ['egg', 'pear', 'tail', 'wing']
const latheCache = new Map<Look, [number, number][]>()

function latheRadius(look: Look, v: number) {
  let points = latheCache.get(look)
  if (!points) latheCache.set(look, (points = profile(look, 96)))
  for (let i = 1; i < points.length; i++) {
    const [r1, y1] = points[i - 1]
    const [r2, y2] = points[i]
    if (v <= y2) return r1 + ((r2 - r1) * (v - y1)) / Math.max(1e-9, y2 - y1)
  }
  return 0
}

// The radius of a round part at height v (-0.5 bottom to 0.5 top), as a fraction of its width
export function radiusAt(part: BuilderPart, v: number): number {
  if (v < -0.5 || v > 0.5) return 0
  const look = kindInfo(part).look
  if (look === 'custom') return 0.5 * (radiusAtHeight(profileOf(part), 0.5 - v) ?? 0)
  if (LATHES.includes(look)) return latheRadius(look, v)
  switch (part.type) {
    case 'cylinder': return 0.5
    case 'cone': return 0.5 * (0.5 - v) // tip at the top
    default: return 0.5 * Math.sqrt(Math.max(0, 1 - 4 * v * v)) // sphere, oval
  }
}

// A point on a round part's surface and the way the surface faces there, in its own frame.
// height: 0 = bottom, 1 = top. around: degrees from the center front, negative toward -x.
export function surfaceAt(part: BuilderPart, height: number, around: number) {
  const { width: w, height: h } = part
  const v = height - 0.5
  const phi = (around * Math.PI) / 180
  const r = radiusAt(part, v) * w
  const e = 0.004
  const slope = (radiusAt(part, Math.min(0.5, v + e)) - radiusAt(part, Math.max(-0.5, v - e))) /
    (Math.min(0.5, v + e) - Math.max(-0.5, v - e))
  // the surface is |(x, z)| = w·r(y/h); its gradient gives the outward normal
  const normal = normalize([Math.sin(phi), (-w / h) * slope, Math.cos(phi)])
  return { point: [r * Math.sin(phi), v * h, r * Math.cos(phi)] as Vec, normal }
}

// ---------- Every part as a solid: its bounding box and an inside test ----------

export interface Solid {
  min: Vec
  max: Vec
  contains: (p: Vec) => boolean
}

// (a/A)² + (b/B)² + ... ≤ 1
const ell = (...pairs: [number, number][]) => pairs.reduce((s, [c, r]) => s + (c / r) ** 2, 0) <= 1

export function solidOf(part: BuilderPart, placement: Placement): Solid {
  const { width: w, height: h } = part
  const look = kindInfo(part).look
  const box = (min: Vec, max: Vec, contains: (p: Vec) => boolean): Solid => ({ min, max, contains })
  const round = (depthScale = 1) => box([-w / 2, -h / 2, (-w / 2) * depthScale], [w / 2, h / 2, (w / 2) * depthScale],
    ([x, y, z]) => Math.hypot(x, z / depthScale) <= radiusAt(part, y / h) * w)
  const ellipsoid = (a: number, b: number, c: number) =>
    box([-a, -b, -c], [a, b, c], ([x, y, z]) => ell([x, a], [y, b], [z, c]))
  const out = outDepth(part)

  switch (look) {
    case 'custom':
    case 'egg':
    case 'pear':
    case 'tail':
      return round()
    case 'wing':
      return round(0.3)
    case 'snout':
    case 'muzzle':
    case 'nose':
    case 'safetyEye':
    case 'beak':
      // a low dome (the beak a cone) standing on z = 0
      return box([-w / 2, -h / 2, 0], [w / 2, h / 2, out], ([x, y, z]) => z >= 0 && ell([x, w / 2], [y, h / 2], [z, out]))
    case 'roundEye':
    case 'ovalEye':
      return box([-w / 2, -h / 2, 0], [w / 2, h / 2, out], ([x, y, z]) => z >= 0 && z <= out && ell([x, w / 2], [y, h / 2]))
    case 'sleepyEye':
      return box([-w / 2, -0.7 * h, 0], [w / 2, 0.7 * h, 0.06], () => true)
    case 'roundEar':
      // a cup, open toward the front
      return box([-w / 2, -h / 2, -0.3 * w], [w / 2, h / 2, 0], ([x, y, z]) => z <= 0 && ell([x, w / 2], [y, h / 2], [z, 0.3 * w]))
    case 'flatEar': {
      const t = Math.min(0.2, w * 0.15)
      return box([-w / 2, -h / 2, -t / 2], [w / 2, h / 2, t / 2], ([x, y]) => y >= -h / 2 && ell([x, w / 2], [y + h / 2, h]))
    }
    case 'pointyEar':
      return box([-w / 2, -h / 2, -0.175 * w], [w / 2, h / 2, 0.175 * w], ([x, y, z]) => {
        const r = 0.5 - y / h // tip at the top
        return r >= 0 && r <= 1 && ell([x, w * r], [z, 0.35 * w * r])
      })
    case 'floppyEar':
      return ellipsoid(w / 2, h / 2, 0.2 * w)
    case 'limb': {
      // a capsule: a tube with round ends
      const r = w / 2
      const half = Math.max(0.005, (h - w) / 2)
      return box([-r, -half - r, -r], [r, half + r, r],
        ([x, y, z]) => Math.hypot(x, Math.max(0, Math.abs(y) - half), z) <= r)
    }
    case 'paw':
      return ellipsoid(w / 2, h / 2, 0.35 * w)
  }

  switch (part.type) {
    case 'sphere':
    case 'oval':
      return ellipsoid(w / 2, h / 2, w / 2)
    case 'halfSphere': {
      const base = placement.lie === 'dome' ? 0 : -h / 2 // open edge at the bottom
      return box([-w / 2, base, -w / 2], [w / 2, base + h, w / 2],
        ([x, y, z]) => y >= base && ell([x, w / 2], [y - base, h], [z, w / 2]))
    }
    case 'cylinder':
    case 'cone':
      return round()
    case 'circle':
      return box([-w / 2, -h / 2, -FLAT / 2], [w / 2, h / 2, FLAT / 2], ([x, y]) => ell([x, w / 2], [y, h / 2]))
    default: // rectangle
      return box([-w / 2, -h / 2, -FLAT / 2], [w / 2, h / 2, FLAT / 2], () => true)
  }
}

// ---------- A little vector math ----------

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const scale = (a: Vec, s: number): Vec => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec, b: Vec): Vec =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function normalize(a: Vec): Vec {
  const len = Math.hypot(...a)
  return len < 1e-12 ? [0, 0, 0] : scale(a, 1 / len)
}

// ---------- A part's turn in 3D ----------

const RAD = Math.PI / 180
const turnZ = (a: number) => ([x, y, z]: Vec): Vec => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z]
const turnX = (a: number) => ([x, y, z]: Vec): Vec => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]
const turnY = (a: number) => ([x, y, z]: Vec): Vec => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]

// Turning a part that isn't laid along a surface: its tilt (tiltY, then tiltX) after its 2D
// rotation, the same as the preview does it (see pose3d.ts). `back` turns the other way.
export function turnOf(part: BuilderPart) {
  const [x, y, z] = [(part.tiltX ?? 0) * RAD, (part.tiltY ?? 0) * RAD, -part.rotation * RAD]
  return {
    to: (v: Vec) => turnY(y)(turnX(x)(turnZ(z)(v))),
    back: (v: Vec) => turnZ(-z)(turnX(-x)(turnY(-y)(v))),
  }
}
