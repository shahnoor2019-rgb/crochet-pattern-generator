import { boundingHalfSize } from './assembly'
import { kindInfo } from './library'
import { radiusAt } from './shape3d'
import type { BuilderPart, PartYarn } from './types'
import {
  FIBERS, HOOKS, STITCH_WIDTH, TOO_LOOSE, TOO_TIGHT, WEIGHTS, WPI_CUTOFFS,
  YARN_EXTRA, YARN_PER_STITCH, YARN_ROUND_TO,
} from './yarnData'
import type { Fiber, FiberId, WeightId, YarnWeight } from './yarnData'

// The yarn helper's logic: gauge from yarn and hook, matching hooks to yarns, finished size and
// how much yarn to buy. The numbers it uses live in yarnData.ts.

export interface Gauge {
  stitchesPerInch: number
  rowsPerInch: number
}

export interface YarnChoice {
  weight: WeightId
  fiber: FiberId
  hookMm: number
  wpi: number | null  // wraps per inch, if the user measured it
  ownGauge: boolean   // "Advanced: enter my own gauge"
}

export const DEFAULT_YARN: YarnChoice = { weight: 'medium', fiber: 'acrylic', hookMm: 3.75, wpi: null, ownGauge: false }

export const weightOf = (id: WeightId): YarnWeight => WEIGHTS.find((w) => w.id === id) ?? WEIGHTS[4]
export const fiberOf = (id: FiberId): Fiber => FIBERS.find((f) => f.id === id) ?? FIBERS[0]

// "3.5 mm (US E-4)"
export function hookLabel(mm: number) {
  const us = HOOKS.find((h) => h.mm === mm)?.us
  return us ? `${mm} mm (US ${us})` : `${mm} mm`
}

// "worsted acrylic"
export function yarnLabel(choice: YarnChoice) {
  return `${weightOf(choice.weight).short} ${fiberOf(choice.fiber).short}`
}

// ---------- Matching yarn and hooks ----------

export function weightFromWpi(wpi: number): WeightId {
  return (WPI_CUTOFFS.find((c) => wpi >= c.min) ?? WPI_CUTOFFS[WPI_CUTOFFS.length - 1]).weight
}

const nearestHook = (mm: number) =>
  HOOKS.reduce((best, h) => (Math.abs(h.mm - mm) < Math.abs(best.mm - mm) ? h : best)).mm

// A hook for firm amigurumi fabric: the middle of the amigurumi range, smaller than the label says
export function suggestHook(weight: WeightId): number {
  const [lo, hi] = weightOf(weight).amigurumi
  const hook = nearestHook((lo + hi) / 2)
  return Math.min(hi, Math.max(lo, hook))
}

// The yarn weights a hook suits for amigurumi (the closest one if none quite fit)
export function weightsForHook(mm: number): WeightId[] {
  const fits = WEIGHTS.filter((w) => mm >= w.amigurumi[0] - TOO_LOOSE && mm <= w.amigurumi[1] + TOO_LOOSE)
  if (fits.length > 0) return fits.map((w) => w.id)
  const distance = (w: YarnWeight) => Math.max(w.amigurumi[0] - mm, mm - w.amigurumi[1])
  return [WEIGHTS.reduce((best, w) => (distance(w) < distance(best) ? w : best)).id]
}

export interface ComboCheck {
  level: 'ok' | 'loose' | 'tight'
  message: string
}

export function checkCombo(weight: WeightId, hookMm: number): ComboCheck {
  const w = weightOf(weight)
  const [lo, hi] = w.amigurumi
  const range = `${lo}–${hi} mm`
  if (hookMm > hi + TOO_LOOSE) {
    return {
      level: 'loose',
      message: `A ${hookMm} mm hook is too big for ${w.short} yarn in amigurumi: the fabric will have gaps and ` +
        `the stuffing will show through. Try ${range}.`,
    }
  }
  if (hookMm < lo - TOO_TIGHT) {
    return {
      level: 'tight',
      message: `A ${hookMm} mm hook is very small for ${w.short} yarn: the fabric will be stiff and hard to work. Try ${range}.`,
    }
  }
  return { level: 'ok', message: `Good match: ${range} gives firm fabric for ${w.short} yarn.` }
}

// ---------- Gauge ----------

const quarter = (v: number) => Math.round(v * 4) / 4

// Single crochet stitches and rounds per inch for this yarn and hook. A stitch is about
// STITCH_WIDTH × (hook + strand) wide; a measured WPI gives the strand thickness directly.
export function estimateGauge(choice: Pick<YarnChoice, 'weight' | 'fiber' | 'hookMm' | 'wpi'>): Gauge {
  const fiber = fiberOf(choice.fiber)
  const strand = choice.wpi && choice.wpi > 0 ? 25.4 / choice.wpi : weightOf(choice.weight).thickness
  const widthMm = STITCH_WIDTH * (choice.hookMm + strand) * fiber.width
  const stitchesPerInch = 25.4 / widthMm
  return { stitchesPerInch: quarter(stitchesPerInch), rowsPerInch: quarter(stitchesPerInch * fiber.rows) }
}

// The gauge a part is worked at: its own yarn's, or the project's
export function partGauge(part: Pick<BuilderPart, 'yarn'>, projectGauge: Gauge): Gauge {
  return part.yarn ? estimateGauge({ ...part.yarn, wpi: null }) : projectGauge
}

// "sport cotton"
export const partYarnLabel = (y: PartYarn) => `${weightOf(y.weight).short} ${fiberOf(y.fiber).short}`

const short = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, ''))

// "about 5 sc and 5.5 rows per inch"
export function describeGauge(g: Gauge) {
  return `about ${short(g.stitchesPerInch)} sc and ${short(g.rowsPerInch)} rows per inch`
}

export const sameGauge = (a: Gauge, b: Gauge) =>
  Math.abs(a.stitchesPerInch - b.stitchesPerInch) < 0.01 && Math.abs(a.rowsPerInch - b.rowsPerInch) < 0.01

// How much bigger a piece comes out when a pattern worked out for `planned` is made at `actual`
// (stitch counts stay the same, each stitch is a different size)
export function sizeFactor(planned: Gauge, actual: Gauge) {
  return Math.sqrt((planned.stitchesPerInch / actual.stitchesPerInch) * (planned.rowsPerInch / actual.rowsPerInch))
}

// ---------- Size of the design ----------

export function designSize(parts: BuilderPart[]) {
  if (parts.length === 0) return { width: 0, height: 0 }
  const boxes = parts.map((p) => ({ p, ...boundingHalfSize(p) }))
  const extent = (lo: number[], hi: number[]) => Math.max(...hi) - Math.min(...lo)
  return {
    width: extent(boxes.map((b) => b.p.x - b.hw), boxes.map((b) => b.p.x + b.hw)),
    height: extent(boxes.map((b) => b.p.y - b.hh), boxes.map((b) => b.p.y + b.hh)),
  }
}

// ---------- Yarn amounts ----------

// Outside area of a round piece, square inches: turn its outline around its axis
// (v runs from -0.5 at the bottom to 0.5 at the top; `from` starts partway up)
function latheArea(part: BuilderPart, radius: (v: number) => number, from = -0.5, steps = 96) {
  let area = 0
  const step = (0.5 - from) / steps
  for (let i = 0; i < steps; i++) {
    const [v1, v2] = [from + i * step, from + (i + 1) * step]
    const [r1, r2] = [radius(v1) * part.width, radius(v2) * part.width]
    area += Math.PI * (r1 + r2) * Math.hypot(r2 - r1, (v2 - v1) * part.height)
  }
  return area
}

// Flattened pieces (wings, floppy ears) are not as fat as they are wide
const FLATTENED: Record<string, number> = { wing: 0.65, floppyEar: 0.7, roundEar: 0.7, pointyEar: 0.8, paw: 0.8 }

// The crocheted area of a part, square inches (0 for safety eyes, which aren't yarn)
export function surfaceArea(part: BuilderPart): number {
  const { width: w, height: h } = part
  const info = kindInfo(part)
  if (part.kind === 'safetyEye' || part.kind === 'stitchedNose' || info.look === 'sleepyEye') return 0
  if (info.mount === 'out') {
    // a low dome or flat piece facing out
    const disc = (Math.PI * w * h) / 4
    return info.look === 'roundEye' || info.look === 'ovalEye' ? disc : disc * 1.3
  }
  if (part.type === 'rectangle') return w * h
  if (part.type === 'circle') return (Math.PI * w * h) / 4
  if (part.type === 'halfSphere') {
    // a dome standing on its open edge: the outline is a quarter ellipse up to the top
    return latheArea({ ...part, height: 2 * h }, (v) => 0.5 * Math.sqrt(Math.max(0, 1 - 4 * v * v)), 0)
  }
  const base = part.type === 'cylinder' ? (Math.PI * w * w) / 4 : 0 // the flat bottom
  return (latheArea(part, (v) => radiusAt(part, v)) + base) * (FLATTENED[part.kind] ?? 1)
}

// Embroidered pieces use a little yarn: a few passes along their length
const embroideryInches = (p: BuilderPart) => (kindInfo(p).look === 'sleepyEye' ? p.width * 4 : 0)

// Yards of yarn for a part. Each sc uses about YARN_PER_STITCH stitch-widths of yarn, and there
// are spi × rpi stitches per square inch, so that's area × rpi × YARN_PER_STITCH inches.
export function partYards(part: BuilderPart, gauge: Gauge) {
  return (surfaceArea(part) * gauge.rowsPerInch * YARN_PER_STITCH + embroideryInches(part)) / 36
}

export interface ShoppingItem {
  color: string
  name: string   // "Brown"
  yards: number  // rounded up, with a little extra
  parts: string[]
  yarn?: PartYarn // set when these parts use their own yarn instead of the project's
}

export interface ShoppingList {
  yarn: ShoppingItem[]
  safetyEyes: { mm: number; count: number }[]
}

export function shoppingList(parts: BuilderPart[], gauge: Gauge): ShoppingList {
  // one entry per color and yarn: a part in its own thinner yarn is a separate ball to buy
  const byYarn = new Map<string, { color: string; yarn?: PartYarn; yards: number; parts: string[] }>()
  for (const p of parts) {
    const yards = partYards(p, partGauge(p, gauge))
    if (yards <= 0) continue
    const color = p.color.toLowerCase()
    const key = p.yarn ? `${color}|${p.yarn.weight}|${p.yarn.fiber}` : color
    const entry = byYarn.get(key) ?? { color, yarn: p.yarn, yards: 0, parts: [] }
    entry.yards += yards
    entry.parts.push(p.name)
    byYarn.set(key, entry)
  }
  const yarn = [...byYarn.values()].map(({ color, yarn, yards, parts }) => ({
    color,
    name: colorName(color),
    yards: Math.max(YARN_ROUND_TO, Math.ceil((yards * (1 + YARN_EXTRA)) / YARN_ROUND_TO) * YARN_ROUND_TO),
    parts,
    ...(yarn ? { yarn } : {}),
  })).sort((a, b) => b.yards - a.yards)

  const eyes = new Map<number, number>()
  for (const p of parts.filter((p) => p.kind === 'safetyEye')) {
    const mm = Math.round(p.width * 25.4)
    eyes.set(mm, (eyes.get(mm) ?? 0) + 1)
  }
  return { yarn, safetyEyes: [...eyes].map(([mm, count]) => ({ mm, count })).sort((a, b) => a.mm - b.mm) }
}

// ---------- Color names, for the shopping list ----------

export function colorName(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16)
  if (Number.isNaN(n)) return 'Yarn'
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1))
  let hue = 0
  if (max !== min) {
    if (max === r) hue = ((g - b) / (max - min) + 6) % 6
    else if (max === g) hue = (b - r) / (max - min) + 2
    else hue = (r - g) / (max - min) + 4
    hue *= 60
  }

  if (l < 0.16) return 'Black'
  if (l > 0.93) return 'White'
  if (s < 0.12) return l < 0.35 ? 'Charcoal' : l < 0.75 ? 'Gray' : 'Light gray'
  // browns and beiges: orange-ish hues that are dark or muted
  if (hue >= 10 && hue < 50 && (s < 0.65 || l < 0.4)) {
    if (l < 0.33) return 'Dark brown'
    if (l < 0.58) return 'Brown'
    return l > 0.8 ? 'Cream' : 'Tan'
  }
  if (hue >= 20 && hue < 50 && l > 0.8) return 'Cream'
  const names: [number, string][] = [[10, 'Red'], [40, 'Orange'], [65, 'Yellow'], [160, 'Green'], [195, 'Teal'],
    [250, 'Blue'], [290, 'Purple'], [335, 'Pink'], [360, 'Red']]
  let name = (names.find(([top]) => hue < top) ?? names[0])[1]
  if (name === 'Red' && l > 0.65) name = 'Pink'
  return l < 0.3 ? `Dark ${name.toLowerCase()}` : l > 0.78 && name !== 'Pink' ? `Light ${name.toLowerCase()}` : name
}
