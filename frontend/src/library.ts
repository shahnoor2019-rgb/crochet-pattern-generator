import type { BuilderPart, ShapeType } from './types'

// The parts you can add, grouped by category. A part's `kind` names what it is (and which
// pattern the backend writes); its `type` is the basic shape it's sized and dragged like.

export type Category = 'basic' | 'heads' | 'face' | 'ears' | 'limbs'

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'basic', label: 'Basic shapes' },
  { id: 'heads', label: 'Heads & bodies' },
  { id: 'face', label: 'Face' },
  { id: 'ears', label: 'Ears' },
  { id: 'limbs', label: 'Limbs & tails' },
]

// How a part is drawn in 2D and 3D
export type Look =
  | 'shape' // just its basic shape
  | 'egg' | 'pear'
  | 'snout' | 'muzzle' | 'beak' | 'nose'
  | 'safetyEye' | 'roundEye' | 'ovalEye' | 'sleepyEye'
  | 'roundEar' | 'flatEar' | 'pointyEar' | 'floppyEar'
  | 'limb' | 'paw' | 'wing' | 'tail'
  | 'custom' // drawn in the profile editor

// How a part sits on whatever it overlaps in the 3D preview:
//  out   - built facing you and stuck onto the surface, pointing outward (eyes, snouts, beaks)
//  flat  - lies flat along the surface (flat circles, rectangles)
//  dome  - a half sphere with its open edge on the surface
//  free  - pushed out onto the surface but keeps its 2D orientation
//  none  - never moved onto a surface (ears, limbs and tails attach at edges)
export type Mount = 'out' | 'flat' | 'dome' | 'free' | 'none'

// Which edge gets sewn on, for the assembly notes
export type Seam = 'open' | 'outer' | 'fold' | 'none' | 'auto'

interface KindInfo {
  label: string
  look: Look
  mount: Mount
  seam: Seam
  depth?: number // 'out' parts: how far they stick out, as a fraction of their smaller side
}

export const KINDS: Record<string, KindInfo> = {
  sphere: { label: 'Sphere', look: 'shape', mount: 'free', seam: 'auto' },
  oval: { label: 'Oval', look: 'shape', mount: 'free', seam: 'auto' },
  halfSphere: { label: 'Half sphere', look: 'shape', mount: 'dome', seam: 'auto' },
  cylinder: { label: 'Cylinder', look: 'shape', mount: 'free', seam: 'auto' },
  cone: { label: 'Cone', look: 'shape', mount: 'free', seam: 'auto' },
  circle: { label: 'Flat circle', look: 'shape', mount: 'flat', seam: 'auto' },
  rectangle: { label: 'Rectangle', look: 'shape', mount: 'flat', seam: 'auto' },

  roundHead: { label: 'Round head', look: 'shape', mount: 'free', seam: 'auto' },
  eggBody: { label: 'Egg body', look: 'egg', mount: 'free', seam: 'auto' },
  pearBody: { label: 'Pear body', look: 'pear', mount: 'free', seam: 'auto' },

  snout: { label: 'Snout', look: 'snout', mount: 'out', seam: 'open', depth: 0.45 },
  muzzle: { label: 'Muzzle', look: 'muzzle', mount: 'out', seam: 'open', depth: 0.4 },
  beak: { label: 'Beak', look: 'beak', mount: 'out', seam: 'open', depth: 0.9 },
  nose: { label: 'Nose', look: 'nose', mount: 'out', seam: 'outer', depth: 0.35 },
  stitchedNose: { label: 'Embroidered nose', look: 'nose', mount: 'out', seam: 'none', depth: 0.08 },
  safetyEye: { label: 'Safety eye', look: 'safetyEye', mount: 'out', seam: 'none', depth: 0.45 },
  roundEye: { label: 'Crocheted round eye', look: 'roundEye', mount: 'out', seam: 'outer', depth: 0.15 },
  ovalEye: { label: 'Oval eye', look: 'ovalEye', mount: 'out', seam: 'outer', depth: 0.15 },
  sleepyEye: { label: 'Sleepy eye', look: 'sleepyEye', mount: 'out', seam: 'none', depth: 0.1 },

  roundEar: { label: 'Round ear', look: 'roundEar', mount: 'none', seam: 'open' },
  flatEar: { label: 'Flat ear', look: 'flatEar', mount: 'none', seam: 'fold' },
  pointyEar: { label: 'Pointy ear', look: 'pointyEar', mount: 'none', seam: 'open' },
  floppyEar: { label: 'Floppy ear', look: 'floppyEar', mount: 'none', seam: 'open' },

  arm: { label: 'Arm', look: 'limb', mount: 'none', seam: 'open' },
  leg: { label: 'Leg', look: 'limb', mount: 'none', seam: 'open' },
  paw: { label: 'Paw', look: 'paw', mount: 'none', seam: 'open' },
  wing: { label: 'Wing', look: 'wing', mount: 'none', seam: 'fold' },
  tail: { label: 'Tail', look: 'tail', mount: 'none', seam: 'open' },

  custom: { label: 'Custom shape', look: 'custom', mount: 'free', seam: 'auto' },
}

export function kindInfo(part: Pick<BuilderPart, 'kind' | 'type'>): KindInfo {
  return KINDS[part.kind] ?? KINDS[part.type]
}

export interface Preset {
  id: string
  category: Category
  kind: string
  label: string  // on the palette button
  name: string   // the new part's name
  type: ShapeType
  width: number
  height: number
  color: string
}

const SKIN = '#e8b59a'
const TAN = '#d9a184'
const CREAM = '#f6e3d3'
const BLACK = '#1d1714'

const preset = (category: Category, kind: string, type: ShapeType, width: number, height: number,
  color: string, label = KINDS[kind].label, name = KINDS[kind].label, id = kind): Preset =>
  ({ id, category, kind, label, name, type, width, height, color })

export const PRESETS: Preset[] = [
  preset('basic', 'sphere', 'sphere', 2, 2, '#e8b59a'),
  preset('basic', 'oval', 'oval', 1.5, 2.5, '#d9a184'),
  preset('basic', 'halfSphere', 'halfSphere', 2, 1, '#c9a7d6'),
  preset('basic', 'cylinder', 'cylinder', 1.5, 2, '#9cc5a1'),
  preset('basic', 'cone', 'cone', 1, 1.5, '#f2d27c'),
  preset('basic', 'circle', 'circle', 1.5, 1.5, '#a9bfe0'),
  preset('basic', 'rectangle', 'rectangle', 2, 1.5, '#f0a8a0'),

  preset('heads', 'roundHead', 'sphere', 3, 3, SKIN, 'Round head', 'Head'),
  preset('heads', 'eggBody', 'oval', 2.6, 3.4, TAN, 'Egg body', 'Body'),
  preset('heads', 'pearBody', 'oval', 3, 3.6, TAN, 'Pear body', 'Body'),

  preset('face', 'snout', 'circle', 1.25, 1.25, CREAM),
  preset('face', 'muzzle', 'oval', 1.6, 1.1, CREAM),
  preset('face', 'beak', 'oval', 0.6, 0.5, '#f2b33d'),
  preset('face', 'nose', 'oval', 0.5, 0.35, '#3b2a24'),
  preset('face', 'stitchedNose', 'oval', 0.4, 0.3, '#3b2a24', 'Embroidered nose', 'Nose'),
  preset('face', 'safetyEye', 'circle', 0.24, 0.24, BLACK, 'Safety eye 6 mm', 'Eye', 'safetyEyeSmall'),
  preset('face', 'safetyEye', 'circle', 0.35, 0.35, BLACK, 'Safety eye 9 mm', 'Eye', 'safetyEyeMedium'),
  preset('face', 'safetyEye', 'circle', 0.47, 0.47, BLACK, 'Safety eye 12 mm', 'Eye', 'safetyEyeLarge'),
  preset('face', 'roundEye', 'circle', 0.4, 0.4, BLACK, 'Crocheted eye', 'Eye'),
  preset('face', 'ovalEye', 'oval', 0.3, 0.45, BLACK, 'Oval eye', 'Eye'),
  preset('face', 'sleepyEye', 'rectangle', 0.5, 0.15, BLACK, 'Sleepy eye', 'Eye'),

  preset('ears', 'roundEar', 'oval', 1, 0.85, SKIN, 'Round ear', 'Ear'),
  preset('ears', 'flatEar', 'halfSphere', 1.2, 0.6, SKIN, 'Flat ear', 'Ear'),
  preset('ears', 'pointyEar', 'cone', 0.9, 1.1, SKIN, 'Pointy ear', 'Ear'),
  preset('ears', 'floppyEar', 'oval', 0.8, 1.8, SKIN, 'Floppy ear', 'Ear'),

  preset('limbs', 'arm', 'cylinder', 0.7, 1.8, TAN),
  preset('limbs', 'leg', 'cylinder', 0.9, 1.4, TAN),
  preset('limbs', 'paw', 'oval', 0.8, 0.6, TAN),
  preset('limbs', 'wing', 'oval', 0.9, 1.5, TAN),
  preset('limbs', 'tail', 'cone', 0.6, 0.9, TAN),
]

// ---------- Shared outlines (2D drawing and 3D lathe shapes use the same profile) ----------

// Half-outline of a round-ish shape as [radius, y] pairs from bottom (y = -0.5) to top (y = 0.5),
// with the widest radius scaled to 0.5
export function profile(look: Look, steps = 32): [number, number][] {
  const points: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI // 0 = bottom, π = top
    const y = -0.5 * Math.cos(t)
    let r = 0.5 * Math.sin(t)
    if (look === 'egg') r *= 1 + 0.14 * Math.cos(t) // fuller at the bottom
    if (look === 'pear') r *= 0.66 + 0.34 * (1 + Math.cos(t)) / 2 // narrow shoulders, wide hips
    if (look === 'wing' || look === 'tail') r *= Math.pow((1 + Math.cos(t)) / 2, 0.6) // rounded bottom, pointed top
    points.push([r, y])
  }
  const widest = Math.max(...points.map(([r]) => r))
  return points.map(([r, y]) => [(r / widest) * 0.5, y])
}

// The same outline as an SVG path around (cx, cy), w wide and h tall (y down)
export function profilePath(look: Look, cx: number, cy: number, w: number, h: number) {
  const half = profile(look)
  const right = half.map(([r, y]) => `${cx + r * w},${cy - y * h}`)
  const left = [...half].reverse().map(([r, y]) => `${cx - r * w},${cy - y * h}`)
  return `M ${[...right, ...left].join(' L ')} Z`
}

// Lighten (amount > 0) or darken (amount < 0) a #rrggbb color
export function shade(color: string, amount: number) {
  const n = parseInt(color.replace('#', ''), 16)
  if (Number.isNaN(n)) return color
  const mix = (c: number) => Math.round(amount > 0 ? c + (255 - c) * amount : c * (1 + amount))
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}
