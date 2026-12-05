import { aspectLock } from './types'
import type { BuilderPart } from './types'

// What sizes a part can actually be crocheted at, for a gauge. The numbers come from the backend
// (GET /api/limits, from SizeRules.java); the arithmetic here is the same as SizeRules' so the
// canvas snaps exactly to the sizes the pattern produces. limits.test.ts checks both against
// limits.fixture.json, which the backend generates.

export interface PartLimits {
  label: string        // "round head"
  minWidth: number     // inches
  minHeight: number    // inches (0 when the height doesn't matter to the pattern)
  widthStep: number    // inches per stitch step (6 sts around, or 1 st across)
  heightStep: number   // inches per row
  minWidthSteps: number
  minRows: number
  height: 'ROWS' | 'LOCKED' | 'DRAWN' // LOCKED: follows the width; DRAWN: only the drawing uses it
  eitherSide: boolean  // flat ovals: rows go on the shorter side, whichever that is
}

export interface LimitsTable {
  gauge: { stitchesPerInch: number; rowsPerInch: number }
  parts: Record<string, PartLimits>
  notCrocheted: string[]
}

// The limits for a part, or null when it has none (safety eyes, embroidery) or none are loaded
export function limitsOf(table: LimitsTable | null | undefined, part: Pick<BuilderPart, 'kind' | 'type'>): PartLimits | null {
  if (!table) return null
  if (part.kind && table.parts[part.kind]) return table.parts[part.kind]
  if (part.kind && table.notCrocheted.includes(part.kind)) return null
  return table.parts[part.type] ?? null
}

// Same as SizeRules.round: three decimals
export const round3 = (v: number) => Math.round(v * 1000) / 1000
const steps = (size: number, step: number) => Math.round(size / step)

export function isTooSmall(l: PartLimits | null, width: number, height: number): boolean {
  if (!l) return false
  if (l.eitherSide) return steps(Math.min(width, height), l.heightStep) < l.minRows
  if (steps(width, l.widthStep) < l.minWidthSteps) return true
  return l.height === 'ROWS' && steps(height, l.heightStep) < l.minRows
}

// The nearest size the pattern can produce, never below the minimum (SizeRules.snap)
export function snapSize(l: PartLimits | null, width: number, height: number): { width: number; height: number } {
  if (!l) return { width, height }
  if (l.eitherSide) {
    const wide = width >= height
    const short = Math.max(l.minRows, steps(Math.min(width, height), l.heightStep)) * l.heightStep
    const long = short + Math.max(0, steps(Math.max(width, height) - short, l.widthStep)) * l.widthStep
    return wide ? { width: round3(long), height: round3(short) } : { width: round3(short), height: round3(long) }
  }
  const w = Math.max(l.minWidthSteps, steps(width, l.widthStep)) * l.widthStep
  const h = l.height === 'ROWS' ? Math.max(l.minRows, steps(height, l.heightStep)) * l.heightStep : height
  return { width: round3(w), height: round3(h) }
}

// Snap a part's new size and keep its shape's proportions (spheres stay round). `tooSmall` says
// the size asked for was below the minimum, so the caller can say why it stopped there.
export function resize(part: BuilderPart, l: PartLimits | null, width: number, height: number) {
  const lock = aspectLock(part.type)
  const asked = { width, height: lock !== null ? width * lock : height }
  const tooSmall = isTooSmall(l, asked.width, asked.height)
  if (!l) return { ...asked, tooSmall }
  const snapped = snapSize(l, asked.width, asked.height)
  return { width: snapped.width, height: lock !== null ? round3(snapped.width * lock) : snapped.height, tooSmall }
}

// The smallest a part can be, keeping its proportions where they're fixed
export function enlargedToMinimum(part: BuilderPart, l: PartLimits) {
  const lock = aspectLock(part.type)
  if (l.eitherSide) {
    // the shorter side grows to the minimum; the longer one stays at least as long
    const wide = part.width >= part.height
    const short = Math.max(Math.min(part.width, part.height), l.minHeight)
    const long = Math.max(Math.max(part.width, part.height), short)
    return resize(part, l, wide ? long : short, wide ? short : long)
  }
  const width = Math.max(part.width, l.minWidth)
  const height = lock !== null ? width * lock : Math.max(part.height, l.minHeight)
  return resize(part, l, width, height)
}

// ---------- Words ----------

export const inches = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1)} in`

// "1.6 in", or "1.1 in wide and 0.5 in tall" when the height has its own minimum
export function smallest(l: PartLimits) {
  return l.height === 'ROWS' && !l.eitherSide ? `${inches(l.minWidth)} wide and ${inches(l.minHeight)} tall` : inches(l.minWidth)
}

// "Too small for super bulky chenille: the smallest sphere is 2.5 in."
export function tooSmallMessage(l: PartLimits, yarn: string) {
  return `Too small for ${yarn}: the smallest ${l.label} is ${smallest(l)}.`
}

// ---------- Fixes ----------

// Crocheted face details that have a store-bought or embroidered alternative
export const EMBROIDERY_SWAP: Record<string, 'safetyEye' | 'stitchedNose'> = {
  roundEye: 'safetyEye', ovalEye: 'safetyEye', nose: 'stitchedNose',
}

const SAFETY_EYE_MM = [6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 24, 30]

// The store-bought safety eye size closest to a width in inches, in inches
export function nearestSafetyEye(widthInches: number): number {
  const mm = SAFETY_EYE_MM.reduce((best, m) => (Math.abs(m - widthInches * 25.4) < Math.abs(best - widthInches * 25.4) ? m : best))
  return round3(mm / 25.4)
}

// The part with its tiny crocheted detail replaced: a safety eye of the nearest size, or an
// embroidered nose of the same size
export function swappedForEmbroidery(part: BuilderPart): BuilderPart {
  const kind = EMBROIDERY_SWAP[part.kind]
  if (kind === 'safetyEye') {
    const size = nearestSafetyEye(part.width)
    return { ...part, kind, type: 'circle', width: size, height: size }
  }
  if (kind === 'stitchedNose') return { ...part, kind }
  return part
}

// ---------- Templates ----------

// How much a set of parts has to grow for every part to be crochetable: 1 when they all are.
// Rounded up to the next 0.05 so the result clears every minimum.
export function scaleToFit(parts: BuilderPart[], limitsFor: (p: BuilderPart) => PartLimits | null): number {
  let factor = 1
  for (const p of parts) {
    const l = limitsFor(p)
    if (!l || !isTooSmall(l, p.width, p.height)) continue
    const need = l.eitherSide
      ? l.minHeight / Math.min(p.width, p.height)
      : Math.max(l.minWidth / p.width, l.height === 'ROWS' ? l.minHeight / p.height : 0)
    factor = Math.max(factor, need)
  }
  return factor === 1 ? 1 : Math.ceil(factor * 20) / 20
}

// Every part grown by `factor` around the canvas corner, so the whole design (and the canvas) grows together
export function scaled(parts: BuilderPart[], factor: number): BuilderPart[] {
  if (factor === 1) return parts
  return parts.map((p) => ({
    ...p,
    x: round3(p.x * factor), y: round3(p.y * factor),
    width: round3(p.width * factor), height: round3(p.height * factor), depth: round3(p.depth * factor),
  }))
}
