import { PRESETS } from './library'
import { mirrorPart } from './mirror'
import type { BuilderPart } from './types'

// Ready-made animals to start a design from. Each is plain data: its parts, the canvas size
// and the gauge it was sized for. Add more by adding to TEMPLATES.

export interface Template {
  id: string
  name: string
  description: string
  premium: boolean // reserved for Pro templates later; every template is free for now
  projectSize: number // canvas size, inches
  gauge: { stitchesPerInch: number; rowsPerInch: number }
  parts: BuilderPart[]
}

const SIZE = 8
const GAUGE = { stitchesPerInch: 4, rowsPerInch: 4 }

type Part = Omit<BuilderPart, 'id' | 'type'>
type Extra = Partial<Pick<BuilderPart, 'rotation' | 'depth' | 'tiltX' | 'tiltY'>>

// A library part: its basic shape comes from the palette preset for that kind.
// Depth: face parts sit on the surface by themselves (0); arms and legs come forward a little,
// tails go behind.
function part(name: string, kind: string, x: number, y: number, width: number, height: number,
  color: string, extra: Extra = {}): Part {
  return { name, kind, x, y, width, height, color, rotation: 0, depth: 0, ...extra }
}

// Left parts are drawn once; the right one is the mirror image
const pair = (left: Part): Part[] => [left, mirrorPart(left as BuilderPart, SIZE)]

// Parts are listed back to front: later ones are drawn on top in 2D
function build(parts: Part[]): BuilderPart[] {
  return parts.map((p, i) => {
    const preset = PRESETS.find((preset) => preset.kind === p.kind)
    if (!preset) throw new Error(`Unknown part kind in a template: ${p.kind}`)
    return { ...p, id: i + 1, type: preset.type }
  })
}

const BLACK = '#1d1714'

const BEAR_FUR = '#b98a5e'
const BEAR_LIGHT = '#f1dcc0'
const DUCK_YELLOW = '#f6d84c'
const DUCK_ORANGE = '#f0922b'
const CAT_FUR = '#9e9a94'
const CAT_PINK = '#e8939f'
const DOG_FUR = '#d6a46a'
const DOG_EARS = '#8a5a35'
const DOG_LIGHT = '#f3e3cc'

export const TEMPLATES: Template[] = [
  {
    id: 'duck',
    name: 'Duck',
    description: 'Round head, egg body, orange beak and feet, little wings',
    premium: false,
    projectSize: SIZE,
    gauge: GAUGE,
    parts: build([
      ...pair(part('Left wing', 'wing', 2.5, 5.1, 0.8, 1.4, DUCK_YELLOW, { rotation: -25 })),
      part('Body', 'eggBody', 4, 5.4, 2.8, 3.0, DUCK_YELLOW),
      ...pair(part('Left foot', 'paw', 3.35, 6.95, 0.9, 0.55, DUCK_ORANGE, { depth: 0.8 })),
      part('Head', 'roundHead', 4, 2.55, 3.0, 3.0, DUCK_YELLOW),
      part('Beak', 'beak', 4, 3.2, 1.0, 0.55, DUCK_ORANGE),
      ...pair(part('Left eye', 'safetyEye', 3.4, 2.4, 0.35, 0.35, BLACK)),
    ]),
  },
  {
    id: 'bear',
    name: 'Bear',
    description: 'Round head, pear body, cupped ears, muzzle and nose, arms and legs',
    premium: false,
    projectSize: SIZE,
    gauge: GAUGE,
    parts: build([
      ...pair(part('Left ear', 'roundEar', 2.75, 1.35, 1.0, 0.85, BEAR_FUR, { rotation: -25 })),
      part('Body', 'pearBody', 4, 5.6, 2.6, 3.0, BEAR_FUR),
      ...pair(part('Left arm', 'arm', 2.65, 5.0, 0.7, 1.5, BEAR_FUR, { rotation: 25, depth: 0.3 })),
      ...pair(part('Left leg', 'leg', 3.3, 6.95, 0.9, 1.1, BEAR_FUR, { depth: 0.6 })),
      part('Head', 'roundHead', 4, 2.6, 3.2, 3.2, BEAR_FUR),
      part('Muzzle', 'muzzle', 4, 3.35, 1.4, 1.0, BEAR_LIGHT),
      part('Nose', 'nose', 4, 3.1, 0.5, 0.35, '#3b2a24'),
      ...pair(part('Left eye', 'safetyEye', 3.4, 2.5, 0.35, 0.35, BLACK)),
    ]),
  },
  {
    id: 'cat',
    name: 'Cat',
    description: 'Round head, egg body, pointy ears, sleepy eyes, long tail',
    premium: false,
    projectSize: SIZE,
    gauge: GAUGE,
    parts: build([
      part('Tail', 'tail', 5.6, 5.4, 0.5, 2.4, CAT_FUR, { rotation: 30, depth: -0.7 }),
      ...pair(part('Left ear', 'pointyEar', 2.95, 1.3, 0.9, 1.0, CAT_FUR, { rotation: -20 })),
      part('Body', 'eggBody', 4, 5.5, 2.4, 2.8, CAT_FUR),
      ...pair(part('Left arm', 'arm', 2.85, 5.0, 0.6, 1.4, CAT_FUR, { rotation: 20, depth: 0.3 })),
      ...pair(part('Left leg', 'leg', 3.35, 6.85, 0.8, 1.0, CAT_FUR, { depth: 0.5 })),
      part('Head', 'roundHead', 4, 2.6, 3.0, 3.0, CAT_FUR),
      part('Nose', 'nose', 4, 3.05, 0.4, 0.3, CAT_PINK),
      ...pair(part('Left eye', 'sleepyEye', 3.35, 2.65, 0.55, 0.18, BLACK)),
    ]),
  },
  {
    id: 'dog',
    name: 'Dog',
    description: 'Round head, egg body, floppy ears, snout and nose, short tail',
    premium: false,
    projectSize: SIZE,
    gauge: GAUGE,
    parts: build([
      part('Tail', 'tail', 5.25, 6.1, 0.5, 0.9, DOG_FUR, { rotation: 45, depth: -0.7 }),
      part('Body', 'eggBody', 4, 5.5, 2.4, 2.8, DOG_FUR),
      ...pair(part('Left arm', 'arm', 2.85, 5.0, 0.6, 1.4, DOG_FUR, { rotation: 20, depth: 0.3 })),
      ...pair(part('Left leg', 'leg', 3.35, 6.85, 0.8, 1.0, DOG_FUR, { depth: 0.5 })),
      part('Head', 'roundHead', 4, 2.6, 3.0, 3.0, DOG_FUR),
      // turned upside down so the open (sewn) end is at the top and the ear hangs from it
      ...pair(part('Left ear', 'floppyEar', 2.5, 2.7, 0.8, 1.8, DOG_EARS, { rotation: -165, depth: 0.1 })),
      part('Snout', 'snout', 4, 3.25, 1.3, 1.3, DOG_LIGHT),
      part('Nose', 'nose', 4, 2.95, 0.55, 0.38, '#3b2a24'),
      ...pair(part('Left eye', 'safetyEye', 3.35, 2.4, 0.35, 0.35, BLACK)),
    ]),
  },
]

// A fresh copy of a template's parts, so editing the canvas never changes the template
export function partsOf(template: Template): BuilderPart[] {
  return template.parts.map((p) => ({ ...p }))
}
