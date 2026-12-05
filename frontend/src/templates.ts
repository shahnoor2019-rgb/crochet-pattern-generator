import { attach } from './attach'
import type { Attachment } from './attach'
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
  gauge: { stitchesPerInch: number; rowsPerInch: number } // the yarn its parts are sized for (see GAUGE)
  parts: BuilderPart[]
}

const SIZE = 8
// The parts are sized for worsted acrylic on the suggested hook (the default yarn), where a
// template comes out about 6-7 in tall. In other yarns it's scaled to match: same stitch counts,
// bigger or smaller stitches. templates.test.ts checks this matches the yarn helper's estimate.
const GAUGE = { stitchesPerInch: 5.25, rowsPerInch: 5.75 }

type Part = Omit<BuilderPart, 'id'>
type Extra = Partial<Pick<BuilderPart, 'rotation' | 'depth' | 'tiltX' | 'tiltY'>>

// A library part; its basic shape comes from the palette preset for that kind
function part(name: string, kind: string, x: number, y: number, width: number, height: number,
  color: string, extra: Extra = {}): Part {
  const preset = PRESETS.find((preset) => preset.kind === kind)
  if (!preset) throw new Error(`Unknown part kind in a template: ${kind}`)
  return { name, kind, type: preset.type, x, y, width, height, color, rotation: 0, depth: 0, ...extra }
}

// A limb, ear, tail or wing sewn onto `parent`: where it sits, how deep and which way it
// points are all worked out from the parent's 3D shape (see attach.ts)
function sewn(name: string, kind: string, width: number, height: number, color: string,
  parent: Part, at: Attachment): Part {
  const limb = part(name, kind, 0, 0, width, height, color)
  return { ...limb, ...attach(limb, parent, SIZE, at) }
}

// Where limbs go, the same on every animal (sides are given for the left one):
//   arms at the shoulders, angled a little down and forward
//   legs at the bottom front, spread apart and pointing forward so the plushie sits
//   tails at the lower back, pointing up and out
const ARM: Attachment = { height: 0.76, around: -72, lean: { out: 0.55, up: -1, forward: 0.3 } }
const LEG: Attachment = { height: 0.14, around: -58, lean: { out: 0.7, up: -0.35, forward: 1 } }
const TAIL: Attachment = { height: 0.28, around: 145, lean: { out: 1, up: 0.8 }, end: -1 }

// How far down the body the head's bottom reaches (0 = bottom, 1 = top), measured from where
// the arms are sewn on: negative sinks it a little past the shoulders, for a cute, snug look
const NECK_GAP = -0.03

// A head sitting on top of the body, sunk in down to the shoulders
function headOn(body: Part, width: number, height: number, color: string): Part {
  const reach = ARM.height + NECK_GAP
  const y = body.y + body.height / 2 - reach * body.height - height / 2
  return part('Head', 'roundHead', body.x, Math.round(y * 100) / 100, width, height, color)
}

// The body, standing with its bottom at `bottom` (inches down the canvas)
const bodyOf = (kind: string, width: number, height: number, color: string, bottom: number) =>
  part('Body', kind, 4, Math.round((bottom - height / 2) * 100) / 100, width, height, color)

// A face part placed relative to the head's center, so it moves with the head
function onFace(head: Part, name: string, kind: string, dx: number, dy: number, width: number, height: number,
  color: string): Part {
  return part(name, kind, Math.round((head.x + dx) * 100) / 100, Math.round((head.y + dy) * 100) / 100, width, height, color)
}

// Left parts are made once; the right one is the mirror image
const pair = (left: Part): Part[] => [left, mirrorPart(left as BuilderPart, SIZE)]

// Parts are listed back to front: later ones are drawn on top in 2D
const build = (parts: Part[]): BuilderPart[] => parts.map((p, i) => ({ ...p, id: i + 1 }))

const BLACK = '#1d1714'
const EYE_12MM = 0.47 // inches: 12 mm safety eyes, the palette's large size
const BROWN_NOSE = '#3b2a24'

const BEAR_FUR = '#b98a5e'
const BEAR_LIGHT = '#f1dcc0'
const DUCK_YELLOW = '#f6d84c'
const DUCK_ORANGE = '#f0922b'
const CAT_FUR = '#9e9a94'
const CAT_PINK = '#e8939f'
const DOG_FUR = '#d6a46a'
const DOG_EARS = '#8a5a35'
const DOG_LIGHT = '#f3e3cc'


function duck(): Part[] {
  const body = bodyOf('eggBody', 3.1, 3.3, DUCK_YELLOW, 6.9)
  const head = headOn(body, 3.0, 3.0, DUCK_YELLOW)
  return [
    // flat wings at the sides, pointed end sewn on just below the neck, angled out from the body
    ...pair(sewn('Left wing', 'wing', 0.8, 1.4, DUCK_YELLOW, body,
      { height: 0.68, around: -86, lean: { out: 0.9, up: -1, forward: -0.15 }, face: 'front' })),
    body,
    // flat feet under the front, heel sewn on, toes forward
    ...pair(sewn('Left foot', 'paw', 0.85, 0.75, DUCK_ORANGE, body,
      { height: 0.08, around: -42, lean: { out: 0.45, up: -0.15, forward: 1 }, face: 'up', end: -1 })),
    head,
    onFace(head, 'Beak', 'beak', 0, 0.42, 1.0, 0.55, DUCK_ORANGE),
    ...pair(onFace(head, 'Left eye', 'safetyEye', -0.62, -0.25, EYE_12MM, EYE_12MM, BLACK)),
  ]
}

function bear(): Part[] {
  const body = bodyOf('pearBody', 2.9, 3.3, BEAR_FUR, 7.1)
  const head = headOn(body, 3.2, 3.2, BEAR_FUR)
  return [
    // cupped ears on the top of the head, open side forward
    ...pair(sewn('Left ear', 'roundEar', 1.0, 0.85, BEAR_FUR, head,
      { height: 0.86, around: -72, lean: { out: 1, up: 0.25 }, face: 'front', end: -1 })),
    body,
    ...pair(sewn('Left arm', 'arm', 0.7, 1.5, BEAR_FUR, body, ARM)),
    ...pair(sewn('Left leg', 'leg', 0.9, 1.1, BEAR_FUR, body, LEG)),
    head,
    onFace(head, 'Muzzle', 'muzzle', 0, 0.55, 1.4, 1.0, BEAR_LIGHT),
    onFace(head, 'Nose', 'nose', 0, 0.3, 0.5, 0.35, BROWN_NOSE),
    ...pair(onFace(head, 'Left eye', 'safetyEye', -0.64, -0.3, EYE_12MM, EYE_12MM, BLACK)),
  ]
}

function cat(): Part[] {
  const body = bodyOf('eggBody', 2.65, 3.1, CAT_FUR, 6.9)
  const head = headOn(body, 3.0, 3.0, CAT_FUR)
  return [
    sewn('Tail', 'tail', 0.5, 2.4, CAT_FUR, body, TAIL),
    // pointy ears on the top of the head, flat side forward
    ...pair(sewn('Left ear', 'pointyEar', 0.9, 1.0, CAT_FUR, head,
      { height: 0.86, around: -62, lean: { out: 1, up: 0.35 }, face: 'front', end: -1 })),
    body,
    ...pair(sewn('Left arm', 'arm', 0.6, 1.4, CAT_FUR, body, ARM)),
    ...pair(sewn('Left leg', 'leg', 0.8, 1.0, CAT_FUR, body, LEG)),
    head,
    onFace(head, 'Nose', 'nose', 0, 0.45, 0.4, 0.3, CAT_PINK),
    ...pair(onFace(head, 'Left eye', 'sleepyEye', -0.65, 0.05, 0.55, 0.18, BLACK)),
  ]
}

function dog(): Part[] {
  const body = bodyOf('eggBody', 2.65, 3.1, DOG_FUR, 6.9)
  const head = headOn(body, 3.0, 3.0, DOG_FUR)
  return [
    sewn('Tail', 'tail', 0.5, 0.9, DOG_FUR, body, TAIL),
    body,
    ...pair(sewn('Left arm', 'arm', 0.6, 1.4, DOG_FUR, body, ARM)),
    ...pair(sewn('Left leg', 'leg', 0.8, 1.0, DOG_FUR, body, LEG)),
    head,
    // floppy ears sewn on at the top of the sides of the head and hanging down
    ...pair(sewn('Left ear', 'floppyEar', 0.8, 1.8, DOG_EARS, head,
      { height: 0.74, around: -82, lean: { out: 0.45, up: -1 }, face: 'front', end: -1 })),
    onFace(head, 'Snout', 'snout', 0, 0.45, 1.3, 1.3, DOG_LIGHT),
    onFace(head, 'Nose', 'nose', 0, 0.15, 0.55, 0.38, BROWN_NOSE),
    ...pair(onFace(head, 'Left eye', 'safetyEye', -0.68, -0.38, EYE_12MM, EYE_12MM, BLACK)),
  ]
}

const template = (id: string, name: string, description: string, parts: Part[]): Template =>
  ({ id, name, description, premium: false, projectSize: SIZE, gauge: GAUGE, parts: build(parts) })

export const TEMPLATES: Template[] = [
  template('bear', 'Bear', 'Round head, pear body, cupped ears, muzzle and nose, arms and legs', bear()),
  template('duck', 'Duck', 'Round head, egg body, orange beak and feet, little wings', duck()),
  template('cat', 'Cat', 'Round head, egg body, pointy ears, sleepy eyes, long tail', cat()),
  template('dog', 'Dog', 'Round head, egg body, floppy ears, snout and nose, short tail', dog()),
]

// What a new visitor gets if they close the welcome without picking: the full Bear
export const DEFAULT_TEMPLATE: Template = TEMPLATES.find((t) => t.id === 'bear')!

// A fresh copy of a template's parts, so editing the canvas never changes the template
export function partsOf(template: Template): BuilderPart[] {
  return template.parts.map((p) => ({ ...p }))
}
