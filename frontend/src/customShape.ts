import type { BuilderPart, CustomProfile, ProfilePoint } from './types'

// Drawn custom shapes: the right half of a side outline, top to bottom, spun around the
// center line. Points are stored as fractions of the part's size so resizing just works:
// x = distance from the center line as a fraction of half the width (0..1),
// y = distance down from the top as a fraction of the height (0..1).

export const DEFAULT_PROFILE: CustomProfile = {
  points: [
    { x: 0, y: 0 },
    { x: 0.55, y: 0.06 },
    { x: 0.9, y: 0.35 },
    { x: 0.75, y: 0.75 },
    { x: 0, y: 1 },
  ],
  openTop: false,
  openBottom: false,
}

// Closed ends sit on the center line so the part closes up
export function snapEnds(profile: CustomProfile): CustomProfile {
  const points = profile.points.map((p) => ({ ...p }))
  const last = points.length - 1
  points[0].y = 0
  points[last].y = 1
  if (!profile.openTop) points[0].x = 0
  if (!profile.openBottom) points[last].x = 0
  return { ...profile, points }
}

const PER_SEGMENT = 16

// A smooth curve through the points (Catmull-Rom). `segment[i]` says which gap between
// control points sample i lies in, so a click on the curve knows where to add a point.
export function sampleProfile(profile: CustomProfile, perSegment = PER_SEGMENT) {
  const p = profile.points
  const points: ProfilePoint[] = []
  const segment: number[] = []
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)]
    const p1 = p[i]
    const p2 = p[i + 1]
    const p3 = p[Math.min(p.length - 1, i + 2)]
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment
      const t2 = t * t
      const t3 = t2 * t
      const at = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      points.push({ x: Math.max(0, at(p0.x, p1.x, p2.x, p3.x)), y: at(p0.y, p1.y, p2.y, p3.y) })
      segment.push(i)
    }
  }
  points.push({ ...p[p.length - 1] })
  segment.push(p.length - 2)
  return { points, segment }
}

export function profileOf(part: Pick<BuilderPart, 'profile'>): CustomProfile {
  return part.profile && part.profile.points.length >= 2 ? part.profile : DEFAULT_PROFILE
}

// The outline in inches for the pattern: radius from the center line and depth from the top
export function profileInInches(part: Pick<BuilderPart, 'profile' | 'width' | 'height'>) {
  const profile = profileOf(part)
  return {
    points: sampleProfile(profile).points.map((p) => ({ radius: (p.x * part.width) / 2, depth: p.y * part.height })),
    openTop: profile.openTop,
    openBottom: profile.openBottom,
  }
}

// The full outline (both halves) as an SVG path around (cx, cy), w wide and h tall
export function customPath(profile: CustomProfile, cx: number, cy: number, w: number, h: number) {
  const half = sampleProfile(profile).points
  const right = half.map((p) => `${cx + (p.x * w) / 2},${cy - h / 2 + p.y * h}`)
  const left = [...half].reverse().map((p) => `${cx - (p.x * w) / 2},${cy - h / 2 + p.y * h}`)
  return `M ${[...right, ...left].join(' L ')} Z`
}

// The widest the shape is at a height (y as a fraction from the top), or null if it doesn't reach it.
// Used to tell whether a point is inside the part and how far it bulges toward you.
export function radiusAtHeight(profile: CustomProfile, y: number): number | null {
  const pts = sampleProfile(profile).points
  let widest: number | null = null
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if ((y < Math.min(a.y, b.y)) || (y > Math.max(a.y, b.y))) continue
    const t = b.y === a.y ? 0.5 : (y - a.y) / (b.y - a.y)
    const r = a.x + t * (b.x - a.x)
    widest = widest === null ? r : Math.max(widest, r)
  }
  return widest
}

// How far along the curve (0 at the top, 1 at the bottom) the outline first reaches a height,
// measured in inches for a part w wide and h tall, the same way the pattern spaces its rounds
export function fractionAlong(profile: CustomProfile, y: number, w: number, h: number): number {
  const pts = sampleProfile(profile).points
  const lengths = [0]
  for (let i = 1; i < pts.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(((pts[i].x - pts[i - 1].x) * w) / 2, (pts[i].y - pts[i - 1].y) * h))
  }
  const total = lengths[lengths.length - 1] || 1
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (y >= Math.min(a.y, b.y) && y <= Math.max(a.y, b.y)) {
      const t = b.y === a.y ? 0 : (y - a.y) / (b.y - a.y)
      return (lengths[i - 1] + t * (lengths[i] - lengths[i - 1])) / total
    }
  }
  return y <= 0 ? 0 : 1
}
