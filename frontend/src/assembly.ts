import type { BuilderPart, PartPattern } from './types'

const TOLERANCE = 0.1 // inches: parts this close count as touching
const SAMPLES = 32 // grid samples across each part when finding where parts meet

// Half the width/height of the box around a part, taking rotation into account
export function boundingHalfSize(p: BuilderPart) {
  const t = (p.rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(t))
  const sin = Math.abs(Math.sin(t))
  return {
    hw: (p.width / 2) * cos + (p.height / 2) * sin,
    hh: (p.width / 2) * sin + (p.height / 2) * cos,
  }
}

function boxesTouch(a: BuilderPart, b: BuilderPart) {
  const A = boundingHalfSize(a)
  const B = boundingHalfSize(b)
  return (
    Math.abs(a.x - b.x) <= A.hw + B.hw + TOLERANCE &&
    Math.abs(a.y - b.y) <= A.hh + B.hh + TOLERANCE
  )
}

// ---------- Rounds from the generated pattern ----------

interface RoundInfo {
  label: string // "Rnd" or "Row"
  number: number
  instruction: string
  stitches: number
}

// "Rnd 5: (3 sc, inc) x6 [30]" -> { label: 'Rnd', number: 5, instruction: '(3 sc, inc) x6', stitches: 30 }
function parseRounds(lines: string[]): RoundInfo[] {
  return lines.flatMap((line) => {
    const m = /^(\w+) (\d+): (.*) \[(\d+)\]$/.exec(line)
    return m ? [{ label: m[1], number: Number(m[2]), instruction: m[3], stitches: Number(m[4]) }] : []
  })
}

// ---------- Geometry in a part's own (unrotated) frame, origin at its center ----------

interface Point { x: number; y: number }

export function toLocal(p: BuilderPart, world: Point): Point {
  const t = (p.rotation * Math.PI) / 180
  const dx = world.x - p.x
  const dy = world.y - p.y
  return { x: dx * Math.cos(t) + dy * Math.sin(t), y: -dx * Math.sin(t) + dy * Math.cos(t) }
}

function toWorld(p: BuilderPart, local: Point): Point {
  const t = (p.rotation * Math.PI) / 180
  return {
    x: p.x + local.x * Math.cos(t) - local.y * Math.sin(t),
    y: p.y + local.x * Math.sin(t) + local.y * Math.cos(t),
  }
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

// Is a local point inside the part's outline (grown by `grow` inches)? Matches ShapeGraphic.
export function inside(p: BuilderPart, { x, y }: Point, grow = 0): boolean {
  const a = p.width / 2 + grow
  const b = p.height / 2 + grow
  switch (p.type) {
    case 'sphere':
    case 'oval':
    case 'circle':
      return (x / a) ** 2 + (y / b) ** 2 <= 1
    case 'halfSphere': {
      // dome: half an ellipse sitting on the bottom edge
      const dy = y - p.height / 2
      return dy <= grow && (x / a) ** 2 + (dy / (p.height + grow)) ** 2 <= 1
    }
    case 'cone': {
      // tip at the top, base at the bottom
      if (y < -b || y > b) return false
      const halfWidth = (p.width / 2) * ((y + p.height / 2) / p.height)
      return Math.abs(x) <= Math.max(0, halfWidth) + grow
    }
    default:
      return Math.abs(x) <= a && Math.abs(y) <= b
  }
}

// Arc length along an ellipse (x = a·sin t, y = -b·cos t) from the top, t = 0, to t
function ellipseArc(a: number, b: number, t: number) {
  const steps = 48
  let sum = 0
  for (let i = 0; i < steps; i++) {
    const m = ((i + 0.5) / steps) * t
    sum += Math.hypot(a * Math.cos(m), b * Math.sin(m))
  }
  return (sum * t) / steps
}

// Where a local point falls in the pattern
interface Spot {
  index: number      // 0-based round/row
  angle?: number     // radians around a 3D round from center front (negative = left as you look at it)
  aroundSts?: number // the same, in stitches
  clock?: number     // flat circles: 1-12 o'clock
  stitch?: number    // rectangles: stitch counted from the left edge (1-based)
}

function locate(p: BuilderPart, rounds: RoundInfo[], { x, y }: Point): Spot {
  const n = rounds.length
  const w = p.width
  const h = p.height
  const pick = (fraction: number, from = 0, count = n - from) =>
    from + clamp(Math.floor(fraction * count), 0, count - 1)

  // 3D shapes: work out the round from the height, then how far around it the point is
  const around = (index: number, radius: number): Spot => {
    const angle = Math.asin(clamp(radius > 0 ? x / radius : 0, -1, 1))
    return { index, angle, aroundSts: (angle / (2 * Math.PI)) * rounds[index].stitches }
  }

  switch (p.type) {
    case 'sphere':
    case 'oval': {
      // round 1 at the top, last round at the bottom, evenly spaced over the surface
      const t = Math.acos(clamp(-y / (h / 2), -1, 1))
      const index = pick(ellipseArc(w / 2, h / 2, t) / ellipseArc(w / 2, h / 2, Math.PI))
      return around(index, (w / 2) * Math.sin(t))
    }
    case 'halfSphere': {
      // round 1 at the top of the dome, the open edge along the bottom
      const t = Math.acos(clamp(-(y - h / 2) / h, 0, 1))
      const index = pick(ellipseArc(w / 2, h, t) / ellipseArc(w / 2, h, Math.PI / 2))
      return around(index, (w / 2) * Math.sin(t))
    }
    case 'cone': {
      // round 1 at the tip, the open base at the bottom
      const fraction = clamp((y + h / 2) / h, 0, 1)
      return around(pick(fraction), (w / 2) * fraction)
    }
    case 'cylinder': {
      // flat base rounds first, then the walls rise from the bottom to the open top
      const base = Math.max(0, rounds.findIndex((r) => r.instruction.startsWith('BLO')))
      const fromBottom = clamp((h / 2 - y) / h, 0, 1)
      return around(pick(fromBottom, base), w / 2)
    }
    case 'circle': {
      // flat, seen face on: rounds grow outward from the center
      const d = Math.hypot(x / (w / 2), y / (h / 2))
      const hour = Math.round((Math.atan2(x, -y) / (2 * Math.PI)) * 12)
      return { index: pick(d), clock: ((hour % 12) + 12) % 12 || 12 }
    }
    default: {
      // rectangle: Row 1 (the chain) along the bottom
      const index = pick(clamp((h / 2 - y) / h, 0, 1))
      const stitch = clamp(Math.floor(((x + w / 2) / w) * rounds[index].stitches) + 1, 1, rounds[index].stitches)
      return { index, stitch }
    }
  }
}

// ---------- Wording ----------

const plural = (label: string) => `${label}s`

function roundRange(rounds: RoundInfo[], spots: Spot[]) {
  const lo = rounds[Math.min(...spots.map((s) => s.index))]
  const hi = rounds[Math.max(...spots.map((s) => s.index))]
  return { lo, hi }
}

function stitchWord(n: number) {
  return `${n} st${n === 1 ? '' : 's'}`
}

// Where on the big part to sew, e.g. "to Head between Rnd 4 and Rnd 7, 6 sts left of the center front"
function placeOn(big: BuilderPart, rounds: RoundInfo[], spots: Spot[]): { text: string; offset?: number } {
  const { lo, hi } = roundRange(rounds, spots)
  const label = lo.label
  const span = lo === hi ? `${label} ${lo.number}` : `${plural(label)} ${lo.number}–${hi.number}`
  const rows = lo === hi ? `on ${label} ${lo.number}` : `between ${label} ${lo.number} and ${label} ${hi.number}`
  const onto = `to ${big.name} ${rows}`

  if (big.type === 'rectangle') {
    const sts = spots.map((s) => s.stitch ?? 1)
    const a = Math.min(...sts)
    const b = Math.max(...sts)
    return { text: `${onto}, ${a === b ? `st ${a}` : `sts ${a}–${b}`} counting from the left edge` }
  }

  const minIndex = Math.min(...spots.map((s) => s.index))
  const maxIndex = Math.max(...spots.map((s) => s.index))

  if (big.type === 'circle') {
    if (maxIndex <= 1) return { text: `to the middle of ${big.name} (${span})` }
    return { text: `${onto}, at the ${spots[Math.floor(spots.length / 2)].clock} o'clock position` }
  }

  // Right by the magic ring or the closing round there's no "front" to measure from
  if (maxIndex <= 1 && big.type !== 'cylinder') return { text: `to the top of ${big.name} (${span})` }
  if (minIndex >= rounds.length - 2 && (big.type === 'sphere' || big.type === 'oval')) {
    return { text: `to the bottom of ${big.name} (${span})` }
  }

  const angles = spots.map((s) => s.angle ?? 0)
  if (Math.min(...angles) < -1.2 && Math.max(...angles) > 1.2) {
    return { text: `${onto}, all the way around` }
  }
  const offset = Math.round(spots.reduce((sum, s) => sum + (s.aroundSts ?? 0), 0) / spots.length)
  const side = offset === 0
    ? 'at the center front'
    : `${stitchWord(Math.abs(offset))} ${offset < 0 ? 'left' : 'right'} of the center front`
  return { text: `${onto}, ${side}`, offset }
}

// Which part of the small piece gets sewn, e.g. "the open edge of Left ear (Rnd 5, 18 sts)"
function partOf(small: BuilderPart, rounds: RoundInfo[], spots: Spot[]) {
  const { lo, hi } = roundRange(rounds, spots)
  const last = rounds[rounds.length - 1]
  const openEnded = small.type === 'cone' || small.type === 'cylinder' || small.type === 'halfSphere'
  if (openEnded && hi === last) {
    return `the open edge of ${small.name} (${last.label} ${last.number}, ${stitchWord(last.stitches)})`
  }
  if (small.type === 'circle') {
    return `the outer edge of ${small.name} (${last.label} ${last.number})`
  }
  return lo === hi
    ? `${lo.label} ${lo.number} of ${small.name}`
    : `${plural(lo.label)} ${lo.number}–${hi.number} of ${small.name}`
}

// ---------- Notes ----------

interface Join {
  small: BuilderPart
  big: BuilderPart
  text: string
  offset?: number
  roundsOnBig: [number, number]
}

function findJoin(a: BuilderPart, b: BuilderPart, ra: RoundInfo[], rb: RoundInfo[]): Join | null {
  const smallFirst = a.width * a.height <= b.width * b.height
  const [small, big] = smallFirst ? [a, b] : [b, a]
  const [smallRounds, bigRounds] = smallFirst ? [ra, rb] : [rb, ra]
  if (smallRounds.length === 0 || bigRounds.length === 0) return null

  // Sample the small part and keep the points that land on (or right next to) the big part
  const onSmall: Spot[] = []
  const onBig: Spot[] = []
  for (let i = 0; i < SAMPLES; i++) {
    for (let j = 0; j < SAMPLES; j++) {
      const local = {
        x: ((i + 0.5) / SAMPLES - 0.5) * small.width,
        y: ((j + 0.5) / SAMPLES - 0.5) * small.height,
      }
      if (!inside(small, local)) continue
      const inBig = toLocal(big, toWorld(small, local))
      if (!inside(big, inBig, TOLERANCE)) continue
      onSmall.push(locate(small, smallRounds, local))
      onBig.push(locate(big, bigRounds, inBig))
    }
  }
  if (onBig.length === 0) return null

  // An open piece (ear, arm, leg) is sewn on by its open edge, so only that edge's footprint counts
  const last = smallRounds.length - 1
  const openEnded = small.type === 'cone' || small.type === 'cylinder' || small.type === 'halfSphere'
  const edge = onBig.filter((_, k) => onSmall[k].index === last)
  const seam = openEnded && edge.length > 0 ? edge : onBig

  const place = placeOn(big, bigRounds, seam)
  const { lo, hi } = roundRange(bigRounds, seam)
  return {
    small,
    big,
    text: `Sew ${partOf(small, smallRounds, onSmall)} ${place.text}`,
    offset: place.offset,
    roundsOnBig: [lo.number, hi.number],
  }
}

export function assemblyNotes(parts: BuilderPart[], patterns: PartPattern[]): string[] {
  const rounds = parts.map((_, i) => parseRounds(patterns[i]?.rounds ?? []))
  const joins: Join[] = []
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (!boxesTouch(parts[i], parts[j])) continue
      const join = findJoin(parts[i], parts[j], rounds[i], rounds[j])
      if (join) joins.push(join)
    }
  }

  // Pairs on the same rounds of the same part, on opposite sides (ears, eyes, arms):
  // say how far apart they are, the way patterns usually do
  return joins.map((join) => {
    const partner = joins.find((other) =>
      other !== join && other.big === join.big &&
      other.offset !== undefined && join.offset !== undefined &&
      Math.sign(other.offset) === -Math.sign(join.offset) && join.offset > 0 &&
      other.roundsOnBig[0] <= join.roundsOnBig[1] && join.roundsOnBig[0] <= other.roundsOnBig[1])
    const apart = partner && partner.offset !== undefined && join.offset !== undefined
      ? ` (${stitchWord(join.offset - partner.offset)} apart from ${partner.small.name})`
      : ''
    return `${join.text}${apart}.`
  })
}
