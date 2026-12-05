import { fractionAlong, profileOf, radiusAtHeight } from './customShape'
import { kindInfo } from './library'
import { add, solidOf, turnOf } from './shape3d'
import type { Vec } from './shape3d'
import { placeParts } from './surface'
import type { Placement } from './surface'
import type { BuilderPart, PartPattern } from './types'

const TOLERANCE = 0.1 // inches: parts this close count as touching
const BEHIND = -0.25  // inches of depth: parts set further back than this go on the back (tails)
const SAMPLES = 32 // grid samples across each part when finding where parts meet
const SIDE = (50 * Math.PI) / 180 // this far round from the front or back counts as the side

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
  if (p.kind === 'custom') {
    // inside the drawn outline at this height
    if (Math.abs(y) > b) return false
    const r = radiusAtHeight(profileOf(p), clamp((y + p.height / 2) / p.height, 0, 1))
    return r !== null && Math.abs(x) <= (r * p.width) / 2 + grow
  }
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

  if (p.kind === 'custom') {
    // rounds are spaced evenly along the drawn curve, from the top
    const profile = profileOf(p)
    const fromTop = clamp((y + h / 2) / h, 0, 1)
    const radius = ((radiusAtHeight(profile, fromTop) ?? 0) * w) / 2
    return around(pick(fractionAlong(profile, fromTop, w, h)), radius)
  }

  // snouts, muzzles and other face pieces face you, so their rounds go outward from the middle
  const shape = kindInfo(p).mount === 'out' ? 'faceOn' : p.type
  switch (shape) {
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
    case 'circle':
    case 'faceOn': {
      // flat or facing you: rounds grow outward from the center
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
// `behind`: the smaller part sits on the back (a tail), so measure from the center back
function placeOn(big: BuilderPart, rounds: RoundInfo[], spots: Spot[], behind = false): { text: string; offset?: number } {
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

  if (big.type === 'circle' || kindInfo(big).mount === 'out') {
    if (maxIndex <= 1) return { text: `to the middle of ${big.name} (${span})` }
    return { text: `${onto}, at the ${spots[Math.floor(spots.length / 2)].clock} o'clock position` }
  }

  // Right by the magic ring or the closing round there's no "front" to measure from
  if (minIndex === 0 && big.type !== 'cylinder') return { text: `to the top of ${big.name} (${span})` }
  if (maxIndex === rounds.length - 1 && (big.type === 'sphere' || big.type === 'oval')) {
    return { text: `to the bottom of ${big.name} (${span})` }
  }

  const angles = spots.map((s) => s.angle ?? 0)
  if (!behind && Math.min(...angles) < -1.2 && Math.max(...angles) > 1.2) {
    return { text: `${onto}, all the way around` }
  }
  const offset = Math.round(spots.reduce((sum, s) => sum + (s.aroundSts ?? 0), 0) / spots.length)
  // Halfway round, on the side, say so too
  const mean = Math.abs(angles.reduce((sum, a) => sum + a, 0) / angles.length)
  const flank = mean > SIDE && mean < Math.PI - SIDE
    ? `on the ${offset < 0 === !behind ? 'left' : 'right'} side, ` : ''
  // Seen from behind, the canvas's right is on your left
  const side = flank + (behind
    ? (offset === 0 ? 'at the center back'
      : `${stitchWord(Math.abs(offset))} ${offset < 0 ? 'right' : 'left'} of the center back (looking at the back)`)
    : offset === 0
      ? 'at the center front'
      : `${stitchWord(Math.abs(offset))} ${offset < 0 ? 'left' : 'right'} of the center front`)
  return { text: `${onto}, ${side}`, offset }
}

// Which part of the small piece gets sewn, e.g. "the open edge of Left ear (Rnd 5, 18 sts)"
// Pieces left open at one end and sewn on by that edge
function sewnByOpenEdge(p: BuilderPart) {
  const seam = kindInfo(p).seam
  if (seam !== 'auto') return seam === 'open'
  return p.type === 'cone' || p.type === 'cylinder' || p.type === 'halfSphere'
}

function partOf(small: BuilderPart, rounds: RoundInfo[], spots: Spot[]) {
  const { lo, hi } = roundRange(rounds, spots)
  const last = rounds[rounds.length - 1]
  const seam = kindInfo(small).seam
  if (seam === 'open' || (sewnByOpenEdge(small) && hi === last)) {
    return `the open edge of ${small.name} (${last.label} ${last.number}, ${stitchWord(last.stitches)})`
  }
  if (seam === 'fold') return `the folded edge of ${small.name}`
  if (seam === 'outer' || small.type === 'circle') {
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

// ---------- Limbs in 3D ----------

// Parts you can find a spot on all the way round (front, sides and back)
const ROUND_TYPES = ['sphere', 'oval', 'cylinder', 'cone', 'halfSphere']

// Ears, limbs, tails and wings stick out of a part, and from the front only the 2D outline shows
// where they meet: an arm on the side looks like it's near the front. Their real 3D pose says
// where they're sewn on, so find the edge that goes into the big part, all round it.
// Returns spots measured from the center front, or from the center back for parts at the back.
function sewnIn3D(small: BuilderPart, big: BuilderPart, bigRounds: RoundInfo[],
  placements: Map<number, Placement>): { spots: Spot[]; behind: boolean } | null {
  const ps = placements.get(small.id)
  const pb = placements.get(big.id)
  if (!ps || !pb || pb.lie !== null || kindInfo(small).mount !== 'none') return null
  if (!ROUND_TYPES.includes(big.type) && big.kind !== 'custom') return null

  // the small part's open edge as a ring, in the big part's own frame
  const small3D = turnOf(small)
  const big3D = turnOf(big)
  const bigSolid = solidOf(big, pb)
  const inBig = (v: Vec) => big3D.back(add(add(small3D.to(v), ps.position), pb.position.map((c) => -c) as Vec))
  const { min, max } = solidOf(small, ps)
  const [rx, rz, cz] = [(max[0] - min[0]) / 2, (max[2] - min[2]) / 2, (max[2] + min[2]) / 2]
  const ring = (end: number) => Array.from({ length: 24 }, (_, k): Vec => {
    const t = (k / 24) * 2 * Math.PI
    return inBig([rx * Math.cos(t), end * (small.height / 2 - 0.2 * small.width), cz + rz * Math.sin(t)])
  })
  // the end that's sewn on is the one sunk into the big part
  const sunk = (points: Vec[]) => points.filter((p) => bigSolid.contains(p)).length
  const [top, bottom] = [ring(1), ring(-1)]
  const edge = sunk(top) >= sunk(bottom) ? top : bottom
  if (sunk(edge) === 0) return null

  // the round from the height; how far round from the angle (0 = center front, + toward the canvas's right)
  const front = edge.map(([x, , z]) => Math.atan2(x, z))
  const middle = Math.atan2(front.reduce((s, a) => s + Math.sin(a), 0), front.reduce((s, a) => s + Math.cos(a), 0))
  // parts drawn flat on the canvas sit right at the side, so only count clearly-behind ones as at the back
  const behind = Math.abs(middle) > Math.PI / 2 + SIDE / 2.5
  const spots = edge.map(([, y], k) => {
    const { index } = locate(big, bigRounds, { x: 0, y: -y })
    const a = front[k]
    // from the back, the canvas's right is still positive (it's on your left as you look)
    const angle = behind ? Math.sign(a) * (Math.PI - Math.abs(a)) : a
    return { index, angle, aroundSts: (angle / (2 * Math.PI)) * bigRounds[index].stitches }
  })
  return { spots, behind }
}

function findJoin(a: BuilderPart, b: BuilderPart, ra: RoundInfo[], rb: RoundInfo[],
  placements: Map<number, Placement>): Join | null {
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
  const openEnded = sewnByOpenEdge(small)
  const edge = onBig.filter((_, k) => onSmall[k].index === last)
  const seam = openEnded && edge.length > 0 ? edge : onBig

  const in3D = sewnIn3D(small, big, bigRounds, placements)
  const where = in3D?.spots ?? seam
  const place = placeOn(big, bigRounds, where, in3D ? in3D.behind : small.depth < BEHIND)
  const { lo, hi } = roundRange(bigRounds, where)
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
  // Face parts (snouts, noses, eyes) are sewn only to the piece they sit on, not everything they overlap
  const hosts = parts.map((p) => (kindInfo(p).mount === 'out' ? hostIndex(parts, rounds, p) : null))
  const appendage = (i: number) => kindInfo(parts[i]).mount === 'none'
  const joined = (i: number, j: number) => !(appendage(i) && appendage(j)) &&
    (hosts[i] === j || hosts[j] === i || (hosts[i] === null && hosts[j] === null))
  // Where parts sit in 3D, relative to each other (so the canvas size doesn't matter)
  const placements = placeParts(parts, 0)
  const joins: Join[] = []
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (!boxesTouch(parts[i], parts[j])) continue
      if (!joined(i, j)) continue
      const join = findJoin(parts[i], parts[j], rounds[i], rounds[j], placements)
      if (join) joins.push(join)
    }
  }

  // Pairs on the same rounds of the same part, on opposite sides (ears, eyes, arms):
  // say how far apart they are, the way patterns usually do
  return joins.map((join) => {
    const partner = joins.find((other) =>
      other !== join && other.big === join.big && other.small.kind === join.small.kind &&
      other.offset !== undefined && join.offset !== undefined &&
      Math.sign(other.offset) === -Math.sign(join.offset) && join.offset > 0 &&
      other.roundsOnBig[0] <= join.roundsOnBig[1] && join.roundsOnBig[0] <= other.roundsOnBig[1])
    const apart = partner && partner.offset !== undefined && join.offset !== undefined
      ? ` (${stitchWord(join.offset - partner.offset)} apart from ${partner.small.name})`
      : ''
    return `${join.text}${apart}.`
  })
}

// ---------- Eyes that aren't crocheted ----------

// What a face part sits on: the smallest crocheted part, bigger than it, under its center
function hostIndex(parts: BuilderPart[], rounds: RoundInfo[][], part: BuilderPart): number | null {
  let best: number | null = null
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    if (p === part || rounds[i].length === 0 || p.width * p.height <= part.width * part.height) continue
    if (!inside(p, toLocal(p, { x: part.x, y: part.y }))) continue
    if (best === null || p.width * p.height < parts[best].width * parts[best].height) best = i
  }
  return best
}

// Safety eyes and embroidered eyes have no rounds of their own, so their pattern starts with
// where they go on the part they sit on, e.g.
// "Insert this 9 mm safety eye between Rnd 11 and Rnd 12 of Head, 12 sts apart from Right eye."
export function eyePlacementNotes(parts: BuilderPart[], patterns: PartPattern[]): Map<number, string> {
  const rounds = parts.map((_, i) => parseRounds(patterns[i]?.rounds ?? []))
  const notes = new Map<number, string>()
  const eyes = parts.filter((p) => p.kind === 'safetyEye' || p.kind === 'sleepyEye' || p.kind === 'stitchedNose')

  const hostOf = (eye: BuilderPart) => hostIndex(parts, rounds, eye)

  const spotted: { eye: BuilderPart; host: number | null; spot?: Spot }[] = eyes.map((eye) => {
    const host = hostOf(eye)
    if (host === null) return { eye, host }
    const spot = locate(parts[host], rounds[host], toLocal(parts[host], { x: eye.x, y: eye.y }))
    return { eye, host, spot }
  })

  for (const { eye, host, spot } of spotted) {
    if (host === null || !spot) {
      notes.set(eye.id, `Place it where you like: on the canvas it isn't on top of a crocheted part.`)
      continue
    }
    const hostRounds = rounds[host]
    const hostName = parts[host].name

    // Another eye of the same kind on the same part, at about the same height, on the other side
    const partner = spotted.find((o) => o.eye !== eye && o.eye.kind === eye.kind && o.host === host && o.spot &&
      Math.abs(o.spot.index - spot.index) <= 1 && o.spot.aroundSts !== undefined && spot.aroundSts !== undefined &&
      Math.sign(o.spot.aroundSts) !== Math.sign(spot.aroundSts))
    let where = ''
    if (partner?.spot?.aroundSts !== undefined && spot.aroundSts !== undefined) {
      const apart = Math.round(Math.abs(spot.aroundSts - partner.spot.aroundSts))
      where = `, ${stitchWord(apart)} apart from ${partner.eye.name}`
    } else if (spot.aroundSts !== undefined) {
      const offset = Math.round(spot.aroundSts)
      where = offset === 0 ? ', at the center front'
        : `, ${stitchWord(Math.abs(offset))} ${offset < 0 ? 'left' : 'right'} of the center front`
    }

    if (eye.kind === 'safetyEye') {
      // The post goes between two rounds
      const i = Math.min(spot.index, hostRounds.length - 2)
      const a = hostRounds[Math.max(0, i)]
      const b = hostRounds[Math.max(0, i) + 1] ?? a
      const mm = Math.round(eye.width * 25.4)
      notes.set(eye.id, `Insert this ${mm} mm safety eye between ${a.label} ${a.number} and ${b.label} ${b.number} `
        + `of ${hostName}${where}.`)
    } else {
      // An embroidered eye covers the rounds from its top edge to its bottom edge
      const at = (dy: number) => locate(parts[host], hostRounds, toLocal(parts[host], { x: eye.x, y: eye.y + dy })).index
      const lo = hostRounds[Math.min(at(-eye.height / 2), at(eye.height / 2))]
      const hi = hostRounds[Math.max(at(-eye.height / 2), at(eye.height / 2))]
      const span = lo === hi ? `on ${lo.label} ${lo.number}` : `between ${lo.label} ${lo.number} and ${hi.label} ${hi.number}`
      notes.set(eye.id, `Embroider it on ${hostName} ${span}${where}.`)
    }
  }
  return notes
}
