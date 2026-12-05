import { describe, expect, it } from 'vitest'
import fixture from './limits.fixture.json'
import { materialsFor } from './materials'
import {
  enlargedToMinimum, isTooSmall, limitsOf, resize, scaleToFit, scaled, snapSize, swappedForEmbroidery,
  tooSmallMessage,
} from './sizeLimits'
import type { LimitsTable, PartLimits } from './sizeLimits'
import { partsOf, TEMPLATES } from './templates'
import type { BuilderPart } from './types'
import { DEFAULT_YARN, estimateGauge, shoppingList, suggestHook } from './yarn'
import type { FiberId, WeightId } from './yarnData'

// limits.fixture.json is written by the backend's LimitsFixtureTest from SizeRules.java, for the
// gauge the yarn helper estimates for each yarn weight. Checking the frontend against it keeps the
// two sides on the same numbers.

interface FixtureYarn {
  yarn: string
  gauge: { stitchesPerInch: number; rowsPerInch: number }
  limits: Record<string, PartLimits>
  samples: [string, number, number, boolean, number, number][]
}
const yarns = (fixture as unknown as { yarns: FixtureYarn[] }).yarns
const tableOf = (y: FixtureYarn): LimitsTable =>
  ({ gauge: y.gauge, parts: y.limits, notCrocheted: ['safetyEye', 'sleepyEye', 'stitchedNose'] })
const byName = (name: string) => tableOf(yarns.find((y) => y.yarn === name)!)

const part = (kind: string, type: BuilderPart['type'], width: number, height: number): BuilderPart =>
  ({ id: 1, name: kind, kind, type, x: 4, y: 4, width, height, rotation: 0, depth: 0, color: '#d9a184' })

describe('the fixture', () => {
  it("uses the yarn helper's own gauge for each yarn", () => {
    for (const y of yarns) {
      const [weight, fiber] = y.yarn.split(' ') as [WeightId, FiberId]
      expect(estimateGauge({ weight, fiber, hookMm: suggestHook(weight), wpi: null }), y.yarn).toEqual(y.gauge)
    }
  })

  it('covers every yarn weight', () => {
    expect(yarns.length).toBeGreaterThanOrEqual(8)
  })
})

describe('snapping and "too small" match the backend exactly', () => {
  for (const y of yarns) {
    it(y.yarn, () => {
      for (const [kind, w, h, tooSmall, sw, sh] of y.samples) {
        const l = y.limits[kind]
        expect(isTooSmall(l, w, h), `${kind} ${w}×${h} too small`).toBe(tooSmall)
        expect(snapSize(l, w, h), `${kind} ${w}×${h} snapped`).toEqual({ width: sw, height: sh })
      }
    })
  }
})

describe('limits for a part', () => {
  const table = byName('medium acrylic')

  it('come from its kind, falling back to its basic shape', () => {
    expect(limitsOf(table, part('nose', 'oval', 1, 1))?.label).toBe('nose')
    expect(limitsOf(table, part('somethingNew', 'oval', 1, 1))?.label).toBe('oval')
  })

  it("don't exist for parts that aren't crocheted, or before they're loaded", () => {
    expect(limitsOf(table, part('safetyEye', 'circle', 0.1, 0.1))).toBeNull()
    expect(limitsOf(table, part('stitchedNose', 'oval', 0.1, 0.1))).toBeNull()
    expect(limitsOf(null, part('sphere', 'sphere', 1, 1))).toBeNull()
  })

  it('stop a resize at the minimum and keep spheres round', () => {
    const l = limitsOf(table, part('sphere', 'sphere', 1, 1))!
    const r = resize(part('sphere', 'sphere', 2, 2), l, 0.2, 0.2)
    expect(r.tooSmall).toBe(true)
    expect(r.width).toBeCloseTo(l.minWidth, 3)
    expect(r.height).toBe(r.width)
  })

  it('say why, in words', () => {
    const l = byName('superBulky chenille').parts.sphere
    expect(tooSmallMessage(l, 'super bulky chenille')).toBe('Too small for super bulky chenille: the smallest sphere is 2.5 in.')
  })
})

describe('fixes for parts that are too small', () => {
  const chunky = byName('superBulky chenille')

  it("the bear's nose is fine in worsted but too small in super bulky chenille", () => {
    const nose = part('nose', 'oval', 0.5, 0.35)
    expect(isTooSmall(limitsOf(byName('medium acrylic'), nose), 0.5, 0.35)).toBe(false)
    expect(isTooSmall(limitsOf(chunky, nose), 0.5, 0.35)).toBe(true)
  })

  it('enlarging to the minimum works for every kind of part', () => {
    for (const [kind, l] of Object.entries(chunky.parts)) {
      const p = part(kind, kind === 'circle' || kind === 'roundEye' || kind === 'snout' ? 'circle' : 'oval', 0.1, 0.12)
      const { width, height } = enlargedToMinimum(p, l)
      expect(isTooSmall(l, width, height), kind).toBe(false)
    }
  })

  it('swaps tiny crocheted eyes for the nearest safety eye, and noses for embroidery', () => {
    const eye = swappedForEmbroidery(part('ovalEye', 'oval', 0.3, 0.45))
    expect(eye.kind).toBe('safetyEye')
    expect(Math.round(eye.width * 25.4)).toBe(8)
    expect(eye.width).toBe(eye.height)
    expect(swappedForEmbroidery(part('nose', 'oval', 0.5, 0.35)).kind).toBe('stitchedNose')
  })
})

describe('templates work in every yarn weight', () => {
  for (const y of yarns) {
    it(y.yarn, () => {
      const table = tableOf(y)
      for (const template of TEMPLATES) {
        const base = partsOf(template)
        const factor = scaleToFit(base, (p) => limitsOf(table, p))
        const parts = scaled(base, factor)
        const small = parts.filter((p) => isTooSmall(limitsOf(table, p), p.width, p.height)).map((p) => p.name)
        expect(small, `${template.name} scaled ${factor}×`).toEqual([])
      }
    })
  }

  it("aren't changed in the default yarn", () => {
    const table = byName('medium acrylic')
    for (const template of TEMPLATES) expect(scaleToFit(partsOf(template), (p) => limitsOf(table, p)), template.name).toBe(1)
  })

  it('grow, keeping their proportions, in super bulky yarn', () => {
    const table = byName('superBulky chenille')
    const bear = TEMPLATES.find((t) => t.id === 'bear')!
    const factor = scaleToFit(partsOf(bear), (p) => limitsOf(table, p))
    expect(factor).toBeGreaterThan(1)
    const [a, b] = [partsOf(bear)[0], scaled(partsOf(bear), factor)[0]]
    expect(b.width / a.width).toBeCloseTo(factor, 2)
    expect(b.x / a.x).toBeCloseTo(factor, 2)
  })
})

describe('a part in its own yarn', () => {
  const gauge = estimateGauge(DEFAULT_YARN)
  const body = { ...part('eggBody', 'oval', 3, 3.5), name: 'Body', color: '#d9a184' }
  const nose = { ...part('nose', 'oval', 0.5, 0.35), id: 2, name: 'Nose', color: '#d9a184',
    yarn: { weight: 'fine' as const, fiber: 'cotton' as const, hookMm: 2.75 } }

  it('is a separate ball in the shopping list, even in the same color', () => {
    const list = shoppingList([body, nose], gauge)
    expect(list.yarn).toHaveLength(2)
    expect(list.yarn.find((y) => y.parts.includes('Nose'))?.yarn?.weight).toBe('fine')
  })

  it('is listed with its yarn and hook in the materials', () => {
    const m = materialsFor([body, nose], gauge, DEFAULT_YARN)
    expect(m.yarn.some((y) => y.text.includes('fine (sport) cotton for Nose'))).toBe(true)
    expect(m.hook).toContain('2.75 mm')
    expect(m.hook).toContain('for Nose')
  })
})
