import { inside, toLocal } from './assembly'
import { profileOf, radiusAtHeight } from './customShape'
import { kindInfo } from './library'
import type { BuilderPart } from './types'

// Where each part sits in the 3D preview. Kept free of three.js so the main page can use it too.

export const FLAT = 0.1 // inches: thickness of flat circles and rectangles
const SINK = 0.25       // how much of a 3D part's thickness is sewn into the part under it

export interface Placement {
  position: [number, number, number] // 3D: origin at the canvas center, y up, z toward you
  normal: [number, number, number]   // which way the surface under it faces (flat parts lie along it)
  hostId: number | null              // the part it sits on, if any
  // How it meets that surface: 'flat' pieces lie along it, a 'dome' (half sphere) has its
  // open edge against it and bulges outward, 'out' parts (eyes, snouts, beaks) are built facing
  // you and point out along it; anything else keeps its 2D orientation
  lie: 'flat' | 'dome' | 'out' | null
}

// How far an 'out' part sticks out from what it sits on
export function outDepth(p: BuilderPart) {
  return (kindInfo(p).depth ?? 0.3) * Math.min(p.width, p.height)
}

const area = (p: BuilderPart) => p.width * p.height
const isFlat = (p: BuilderPart) => kindInfo(p).mount === 'flat'

// How far a part bulges toward the viewer at a point (2D coordinates in its own frame), or null if outside it
function bulge(p: BuilderPart, x: number, y: number): number | null {
  if (!inside(p, { x, y })) return null
  const w = p.width
  const h = p.height
  const root = (v: number) => Math.sqrt(Math.max(0, v))
  // eyes, snouts, noses: a low dome standing on the surface they're sewn to
  if (kindInfo(p).mount === 'out') return outDepth(p) * root(1 - (x / (w / 2)) ** 2 - (y / (h / 2)) ** 2)
  // drawn shapes are round from above, as wide as the outline at this height
  if (p.kind === 'custom') {
    const r = ((radiusAtHeight(profileOf(p), (y + h / 2) / h) ?? 0) * w) / 2
    return root(r * r - x * x)
  }
  switch (p.type) {
    case 'sphere':
    case 'oval': // ellipsoid, as deep as it is wide
      return (w / 2) * root(1 - (x / (w / 2)) ** 2 - (y / (h / 2)) ** 2)
    case 'halfSphere': // dome standing on its open edge at the bottom
      return (w / 2) * root(1 - (x / (w / 2)) ** 2 - ((y - h / 2) / h) ** 2)
    case 'cylinder':
      return root((w / 2) ** 2 - x ** 2)
    case 'cone': { // tip at the top
      const r = (w / 2) * ((y + h / 2) / h)
      return root(r * r - x * x)
    }
    default: // flat parts
      return FLAT / 2
  }
}

// The front surface of `host` at a 2D canvas point: its depth and which way it faces
function surfaceOf(host: BuilderPart, placed: Placement, X: number, Y: number) {
  const depthAt = (px: number, py: number) => {
    const local = toLocal(host, { x: px, y: py })
    const b = bulge(host, local.x, local.y)
    return b === null ? null : placed.position[2] + b
  }
  const z = depthAt(X, Y)
  if (z === null) return null
  if (isFlat(host)) return { z, normal: placed.normal }

  // Slope from small steps either side (canvas y points down, 3D y points up)
  const e = 0.02
  const slope = (a: number | null, b: number | null) => (a === null || b === null ? 0 : (a - b) / (2 * e))
  const dzdX = slope(depthAt(X + e, Y), depthAt(X - e, Y))
  const dzdY = slope(depthAt(X, Y + e), depthAt(X, Y - e))
  const n: [number, number, number] = [-dzdX, dzdY, 1]
  const len = Math.hypot(...n)
  return { z, normal: n.map((v) => v / len) as [number, number, number] }
}

// Parts whose center sits on a bigger part (eyes, snouts, beaks, patches) are moved out onto its
// front surface instead of sitting inside it. A part's own depth setting nudges it further.
export function placeParts(parts: BuilderPart[], size: number): Map<number, Placement> {
  const placements = new Map<number, Placement>()
  const biggestFirst = [...parts].sort((a, b) => area(b) - area(a))

  for (const p of biggestFirst) {
    const x = p.x - size / 2
    const y = size / 2 - p.y

    // Of the bigger parts under this one's center, it sits on the one closest to the viewer
    let best: { host: BuilderPart; z: number; normal: [number, number, number] } | null = null
    for (const host of biggestFirst) {
      if (host === p) break
      if (area(host) <= area(p)) continue
      const s = surfaceOf(host, placements.get(host.id)!, p.x, p.y)
      if (s && (!best || s.z > best.z)) best = { host, ...s }
    }

    const mount = kindInfo(p).mount
    if (mount === 'none') best = null // ears, limbs and tails attach at edges, so leave them be

    if (!best) {
      const lie = mount === 'out' ? 'out' : null
      placements.set(p.id, { position: [x, y, p.depth], normal: [0, 0, 1], hostId: null, lie })
    } else if (mount === 'out') {
      // standing on the surface, a hair below it, pointing out along it
      const [nx, ny, nz] = best.normal
      const sink = -0.02
      placements.set(p.id, {
        position: [x + nx * sink, y + ny * sink, best.z + nz * sink + p.depth],
        normal: best.normal,
        hostId: best.host.id,
        lie: 'out',
      })
    } else if (mount === 'dome') {
      // open edge on the surface (a hair below it), dome facing out
      const [nx, ny, nz] = best.normal
      const sink = -0.02
      placements.set(p.id, {
        position: [x + nx * sink, y + ny * sink, best.z + nz * sink + p.depth],
        normal: best.normal,
        hostId: best.host.id,
        lie: 'dome',
      })
    } else if (isFlat(p)) {
      // lie flat on the surface, following its curve
      const [nx, ny, nz] = best.normal
      const lift = FLAT / 2
      placements.set(p.id, {
        position: [x + nx * lift, y + ny * lift, best.z + nz * lift + p.depth],
        normal: best.normal,
        hostId: best.host.id,
        lie: 'flat',
      })
    } else {
      // stick out of the surface, with a little of it sewn in
      const halfThickness = p.width / 2
      placements.set(p.id, {
        position: [x, y, best.z + halfThickness * (1 - 2 * SINK) + p.depth],
        normal: best.normal,
        hostId: best.host.id,
        lie: null,
      })
    }
  }
  return placements
}
