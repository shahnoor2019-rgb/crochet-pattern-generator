import { kindInfo } from './library'
import { outDepth } from './surface'
import { radiusAt } from './shape3d'
import type { BuilderPart, PartPattern } from './types'
import { colorName, fiberOf, hookLabel, shoppingList, weightOf } from './yarn'
import type { PartYarn } from './types'
import type { Gauge, YarnChoice } from './yarn'

// What you need to make the design, the way a published pattern lists it at the top.

// ---------- Stuffing ----------

// Firmly stuffed amigurumi: grams of polyester fiberfill per cubic inch (about 0.055 g/cm³,
// firmer than a pillow), and the step the estimate is rounded up to
export const FIBERFILL_G_PER_IN3 = 0.9
const FIBERFILL_ROUND_TO = 5

// How full each kind of part is stuffed (0 = not stuffed). Bodies and heads are stuffed firmly;
// limbs and tails a little less; snouts lightly; flat pieces, ears and wings not at all.
const STUFFING: Record<string, number> = {
  sphere: 1, oval: 1, cylinder: 0.8, cone: 0.8, halfSphere: 0.6, circle: 0, rectangle: 0,
  roundHead: 1, eggBody: 1, pearBody: 1, custom: 1,
  snout: 0.6, muzzle: 0.6, beak: 0.5, nose: 0, stitchedNose: 0, safetyEye: 0, roundEye: 0, ovalEye: 0, sleepyEye: 0,
  roundEar: 0, flatEar: 0, pointyEar: 0, floppyEar: 0, wing: 0,
  arm: 0.8, leg: 0.8, paw: 0.6, tail: 0.6,
}

// Volume of a part in cubic inches: round parts turned around their axis, face pieces as low domes
export function volume(part: BuilderPart): number {
  const { width: w, height: h } = part
  if (kindInfo(part).mount === 'out') return (2 / 3) * Math.PI * (w / 2) * (h / 2) * outDepth(part)
  if (part.type === 'circle' || part.type === 'rectangle') return 0
  if (part.type === 'halfSphere') return (2 / 3) * Math.PI * (w / 2) ** 2 * h
  const steps = 96
  let v = 0
  for (let i = 0; i < steps; i++) {
    const r = radiusAt(part, (i + 0.5) / steps - 0.5) * w
    v += Math.PI * r * r * (h / steps)
  }
  return v
}

export function stuffingGrams(parts: BuilderPart[]) {
  const grams = parts.reduce((sum, p) => sum + volume(p) * (STUFFING[p.kind] ?? STUFFING[p.type] ?? 0), 0)
    * FIBERFILL_G_PER_IN3
  return grams <= 0 ? 0 : Math.ceil(grams / FIBERFILL_ROUND_TO) * FIBERFILL_ROUND_TO
}

// ---------- The list ----------

export interface Materials {
  yarn: { color: string; text: string }[]
  hook: string
  safetyEyes: string[]
  stuffing: string | null
  notions: string[]
  optional: string[]
}

// embroidered, not crocheted: these use floss, not yarn
const EMBROIDERED = new Set(['sleepyEye', 'stitchedNose'])
const embroidered = (p: BuilderPart) => EMBROIDERED.has(p.kind) || kindInfo(p).look === 'sleepyEye'
const POSABLE = new Set(['arm', 'leg', 'tail'])
const SITTING_BODIES = new Set(['eggBody', 'pearBody'])

const list = (names: string[]) =>
  names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export function materialsFor(parts: BuilderPart[], gauge: Gauge, yarn: YarnChoice): Materials {
  // embroidered features are done in floss (under Notions), not yarn
  const shopping = shoppingList(parts.filter((p) => !embroidered(p)), gauge)
  const describe = (y: Pick<PartYarn, 'weight' | 'fiber'>) =>
    `${weightOf(y.weight).name.toLowerCase()} (${weightOf(y.weight).short}) ${fiberOf(y.fiber).short}`
  const grams = stuffingGrams(parts)

  // Embroidery floss for embroidered features, by color
  const stitched = parts.filter(embroidered)
  const floss = [...new Set(stitched.map((p) => colorName(p.color).toLowerCase()))]
  const notions = ['Stitch markers', 'Tapestry needle', 'Scissors']
  if (stitched.length > 0) {
    notions.push(`Embroidery floss (${list(floss)}) for ${list([...new Set(stitched.map((p) => p.name))])}`)
  }

  // Parts in their own yarn need their own hook too
  const ownHooks = new Map<number, string[]>()
  for (const p of parts.filter((p) => p.yarn && p.yarn.hookMm !== yarn.hookMm && !embroidered(p))) {
    ownHooks.set(p.yarn!.hookMm, [...(ownHooks.get(p.yarn!.hookMm) ?? []), p.name])
  }
  const hook = ownHooks.size === 0 ? hookLabel(yarn.hookMm)
    : [hookLabel(yarn.hookMm), ...[...ownHooks].map(([mm, names]) => `${hookLabel(mm)} for ${list(names)}`)].join('; ')

  // Optional extras, only when they'd help: wire long thin limbs; weight a body that sits
  const optional: string[] = []
  const long = parts.filter((p) => POSABLE.has(p.kind) && p.height >= 3 * p.width)
  if (long.length > 0) optional.push(`Pipe cleaners, to make ${list(long.map((p) => p.name))} posable`)
  const body = parts.find((p) => SITTING_BODIES.has(p.kind))
  if (body) optional.push(`Poly pellets, a spoonful in the bottom of ${body.name} so it sits steady`)

  return {
    yarn: shopping.yarn.map((y) => ({
      color: y.color,
      text: y.yarn ? `${y.name}, ${describe(y.yarn)} for ${list(y.parts)}: about ${y.yards} yd`
        : `${y.name}, ${describe(yarn)}: about ${y.yards} yd`,
    })),
    hook,
    safetyEyes: shopping.safetyEyes.map((e) => `${e.count} × ${e.mm} mm safety eye${e.count === 1 ? '' : 's'}`),
    stuffing: grams > 0 ? `Polyester fiberfill: about ${grams} g (${Math.max(0.5, Math.ceil((grams / 28.35) * 2) / 2)} oz)` : null,
    notions,
    optional,
  }
}

// ---------- Abbreviations ----------

export interface Abbreviation {
  short: string
  meaning: string
  match?: RegExp // only listed when the pattern uses it; the standard ones are always listed
}

// US crochet terms
export const ABBREVIATIONS: Abbreviation[] = [
  { short: 'ch', meaning: 'chain' },
  { short: 'sc', meaning: 'single crochet' },
  { short: 'inc', meaning: 'increase: 2 sc in the same stitch' },
  { short: 'dec', meaning: 'decrease: sc 2 stitches together (an invisible decrease works best)' },
  { short: 'BLO', meaning: 'back loop only' },
  { short: 'st(s)', meaning: 'stitch(es)' },
  { short: 'rnd', meaning: 'round' },
  { short: 'FO', meaning: 'fasten off' },
  { short: 'sl st', meaning: 'slip stitch', match: /\bsl st\b/ },
  { short: 'MR', meaning: 'magic ring: an adjustable loop you crochet into, then pull closed', match: /magic ring/i },
  { short: '( ) x6', meaning: 'repeat what is in the brackets 6 times', match: /\) x\d/ },
  { short: '[30]', meaning: 'the number of stitches at the end of the round', match: /\[\d+\]$/m },
]

export function abbreviationsFor(patterns: PartPattern[]): Abbreviation[] {
  const text = patterns.flatMap((p) => p.rounds).join('\n')
  return ABBREVIATIONS.filter((a) => !a.match || a.match.test(text))
}
