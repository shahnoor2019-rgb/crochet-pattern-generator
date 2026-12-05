import { boundingHalfSize } from './assembly'
import { isTooSmall, nearestSafetyEye, round3, scaleToFit } from './sizeLimits'
import type { PartLimits } from './sizeLimits'
import type { BuilderPart } from './types'

// Scaling a whole design: "Project size" is the finished height, so changing it grows or shrinks
// every part together (positions, sizes and depth) around the design's center. The canvas is
// then sized to fit and the design centered on it. Everything here is plain math, so it's tested
// in scaleDesign.test.ts.

export interface Bounds {
  minX: number; maxX: number; minY: number; maxY: number
  width: number; height: number
  cx: number; cy: number
}

// The box around every part (rotation included), or null for an empty design
export function boundsOf(parts: BuilderPart[]): Bounds | null {
  if (parts.length === 0) return null
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const p of parts) {
    const { hw, hh } = boundingHalfSize(p)
    minX = Math.min(minX, p.x - hw)
    maxX = Math.max(maxX, p.x + hw)
    minY = Math.min(minY, p.y - hh)
    maxY = Math.max(maxY, p.y + hh)
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 }
}

// Room around the design on the canvas: the canvas is this much bigger than the design's longer side
export const CANVAS_MARGIN = 1.25
export const MIN_CANVAS = 2
export const MAX_CANVAS = 60

// A canvas size (whole inches) that holds the design with some room around it
export function canvasFor(parts: BuilderPart[]): number {
  const b = boundsOf(parts)
  if (!b) return 8
  return Math.min(MAX_CANVAS, Math.max(MIN_CANVAS, Math.ceil(Math.max(b.width, b.height) * CANVAS_MARGIN)))
}

// The smallest canvas the design still fits on
export function smallestCanvas(parts: BuilderPart[]): number {
  const b = boundsOf(parts)
  return b ? Math.max(MIN_CANVAS, Math.ceil(Math.max(b.width, b.height))) : MIN_CANVAS
}

// Every part moved together so the design's center is the canvas's center
export function centeredOn(parts: BuilderPart[], size: number): BuilderPart[] {
  const b = boundsOf(parts)
  if (!b) return parts
  const dx = size / 2 - b.cx
  const dy = size / 2 - b.cy
  if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005) return parts
  return parts.map((p) => ({ ...p, x: round3(p.x + dx), y: round3(p.y + dy) }))
}

// Every part grown by `factor` around `center`: positions, sizes and depth. Angles stay as they
// are, and drawn profiles are stored as fractions of the part's size, so they keep their shape.
// Safety eyes are bought in fixed sizes, so they go to the nearest one.
export function scaleAbout(parts: BuilderPart[], factor: number, center: { x: number; y: number }): BuilderPart[] {
  if (factor === 1) return parts
  return parts.map((p) => {
    const next = {
      ...p,
      x: round3(center.x + (p.x - center.x) * factor),
      y: round3(center.y + (p.y - center.y) * factor),
      width: round3(p.width * factor),
      height: round3(p.height * factor),
      depth: round3(p.depth * factor),
    }
    if (p.kind === 'safetyEye') {
      const size = nearestSafetyEye(next.width)
      return { ...next, width: size, height: size }
    }
    return next
  })
}

// How far a part can shrink and still be crocheted: the factor that brings it down to its
// minimum (0 when it has no limits, like safety eyes). Parts already too small are left out,
// since they're flagged separately and shouldn't stop the rest from shrinking.
// Found by halving with the very check that flags parts, so the two always agree.
export function shrinkLimit(p: BuilderPart, l: PartLimits | null): number {
  if (!l || isTooSmall(l, p.width, p.height)) return 0
  let [lo, hi] = [0, 1] // too small at lo, fine at hi
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (isTooSmall(l, round3(p.width * mid), round3(p.height * mid))) lo = mid
    else hi = mid
  }
  return hi
}

// The smallest factor every part can be scaled by, rounded up a little so the result clears
// every minimum
export function minScale(parts: BuilderPart[], limitsFor: (p: BuilderPart) => PartLimits | null): number {
  const need = parts.reduce((most, p) => Math.max(most, shrinkLimit(p, limitsFor(p))), 0)
  return need === 0 ? 0 : Math.ceil(need * 1000) / 1000
}

export interface ScalePlan {
  parts: BuilderPart[]
  canvasSize: number
  factor: number    // what the design was actually scaled by
  height: number    // its finished height now, inches
  limited: boolean  // it couldn't get as small as asked: it stopped at the smallest workable size
  limitedBy: string[] // names of the parts that stopped it
}

// Scale a design to a finished height (inches), never below what the yarn can make. Returns
// null when there's nothing to scale. The canvas is resized to fit and the design centered.
export function scaleToHeight(parts: BuilderPart[], height: number,
  limitsFor: (p: BuilderPart) => PartLimits | null): ScalePlan | null {
  const b = boundsOf(parts)
  if (!b || b.height <= 0 || !(height > 0)) return null
  return scaleBy(parts, height / b.height, limitsFor)
}

// The same, by a factor
export function scaleBy(parts: BuilderPart[], factor: number,
  limitsFor: (p: BuilderPart) => PartLimits | null): ScalePlan | null {
  const b = boundsOf(parts)
  if (!b || !(factor > 0)) return null
  const floor = factor < 1 ? minScale(parts, limitsFor) : 0
  const used = Math.max(factor, Math.min(1, floor)) // shrinking never ends up growing
  const limited = used > factor + 1e-9
  // the parts at their minimum: the ones that stopped it
  const limitedBy = limited ? parts.filter((p) => shrinkLimit(p, limitsFor(p)) >= floor - 0.001).map((p) => p.name) : []
  const grown = scaleAbout(parts, used, { x: b.cx, y: b.cy })
  const canvasSize = canvasFor(grown)
  return {
    parts: centeredOn(grown, canvasSize),
    canvasSize,
    factor: used,
    height: boundsOf(grown)?.height ?? 0,
    limited,
    limitedBy,
  }
}

// A design sized for a yarn (used for templates): scaled by `factor` (how much bigger the
// template comes out in this yarn, see sizeFactor), then grown further if any part would be too
// small to crochet. `grownBy` is that extra growth (1 when none was needed) and `tooSmall` names
// the parts that needed it.
export function sizedFor(parts: BuilderPart[], factor: number, limitsFor: (p: BuilderPart) => PartLimits | null) {
  const b = boundsOf(parts)
  if (!b) return { parts, canvasSize: 8, grownBy: 1, tooSmall: [] as string[], height: 0 }
  const center = { x: b.cx, y: b.cy }
  const first = scaleAbout(parts, factor, center)
  const tooSmall = first.filter((p) => isTooSmall(limitsFor(p), p.width, p.height)).map((p) => p.name)
  const grownBy = scaleToFit(first, limitsFor)
  const grown = scaleAbout(first, grownBy, center)
  const canvasSize = canvasFor(grown)
  return { parts: centeredOn(grown, canvasSize), canvasSize, grownBy, tooSmall, height: boundsOf(grown)?.height ?? 0 }
}

// ---------- Parts off the canvas ----------

// Parts with no piece at all on the canvas
export function partsOffCanvas(parts: BuilderPart[], size: number): BuilderPart[] {
  return parts.filter((p) => {
    const { hw, hh } = boundingHalfSize(p)
    return p.x + hw < 0 || p.x - hw > size || p.y + hh < 0 || p.y - hh > size
  })
}

// Bring every part back onto the canvas without changing how they sit together: center the
// design, and grow the canvas first if the design doesn't fit on it
export function broughtBack(parts: BuilderPart[], size: number): { parts: BuilderPart[]; canvasSize: number } {
  const canvasSize = smallestCanvas(parts) <= size ? size : canvasFor(parts)
  return { parts: centeredOn(parts, canvasSize), canvasSize }
}

// "Head", "Head and Body", "Head, Body and Tail"
export function listNames(names: string[]): string {
  return names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}
