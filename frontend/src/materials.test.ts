import { describe, expect, it } from 'vitest'
import { abbreviationsFor, materialsFor, stuffingGrams, volume } from './materials'
import { TEMPLATES } from './templates'
import type { BuilderPart } from './types'
import { DEFAULT_YARN, estimateGauge } from './yarn'

const template = (id: string) => TEMPLATES.find((t) => t.id === id)!.parts
const gauge = estimateGauge(DEFAULT_YARN)
const ball = (extra: Partial<BuilderPart> = {}): BuilderPart => ({ id: 1, name: 'Ball', kind: 'sphere', type: 'sphere',
  x: 4, y: 4, width: 2, height: 2, color: '#b98a5e', rotation: 0, depth: 0, ...extra })

describe('stuffing', () => {
  it('measures volumes', () => {
    expect(volume(ball())).toBeCloseTo((4 / 3) * Math.PI, 1)
    expect(volume(ball({ kind: 'cylinder', type: 'cylinder' }))).toBeCloseTo(2 * Math.PI, 1)
    expect(volume(ball({ kind: 'circle', type: 'circle' }))).toBe(0)
  })

  it('estimates a sensible amount of fiberfill for a 6-7 inch animal', () => {
    const grams = stuffingGrams(template('bear'))
    expect(grams).toBeGreaterThanOrEqual(20)
    expect(grams).toBeLessThanOrEqual(60)
    expect(grams % 5).toBe(0)
  })

  it("doesn't stuff flat pieces, ears or eyes", () => {
    expect(stuffingGrams([ball({ kind: 'circle', type: 'circle' }), ball({ kind: 'floppyEar', type: 'oval' }),
      ball({ kind: 'safetyEye', type: 'circle' })])).toBe(0)
  })
})

describe('materials list', () => {
  it('lists yarn by color with weight, fiber and yards, the hook, eyes and stuffing', () => {
    const m = materialsFor(template('bear'), gauge, DEFAULT_YARN)
    expect(m.yarn[0].text).toMatch(/^Brown, medium \(worsted\) acrylic: about \d+ yd$/)
    expect(m.hook).toBe('3.75 mm (US F-5)')
    expect(m.safetyEyes).toEqual(['2 × 12 mm safety eyes'])
    expect(m.stuffing).toMatch(/^Polyester fiberfill: about \d+ g \(\d+(\.5)? oz\)$/)
    expect(m.notions).toEqual(['Stitch markers', 'Tapestry needle', 'Scissors'])
  })

  it('adds embroidery floss only when something is embroidered', () => {
    const cat = materialsFor(template('cat'), gauge, DEFAULT_YARN)
    expect(cat.notions).toContain('Embroidery floss (black) for Left eye and Right eye')
    expect(cat.yarn.map((y) => y.text.split(',')[0])).toEqual(['Gray', 'Pink']) // no yarn for the floss eyes
    expect(materialsFor(template('duck'), gauge, DEFAULT_YARN).notions.join()).not.toMatch(/floss/)
  })

  it('suggests pipe cleaners only for long limbs, and pellets for a body that sits', () => {
    const cat = materialsFor(template('cat'), gauge, DEFAULT_YARN).optional
    expect(cat).toContain('Pipe cleaners, to make Tail posable')
    expect(cat.some((o) => o.startsWith('Poly pellets'))).toBe(true)
    expect(materialsFor(template('bear'), gauge, DEFAULT_YARN).optional.join()).not.toMatch(/Pipe cleaners/)
    expect(materialsFor([ball()], gauge, DEFAULT_YARN).optional).toEqual([])
  })
})

describe('abbreviations', () => {
  const pattern = (rounds: string[]) => [{ name: 'Ball', type: 'sphere' as const, totalRounds: rounds.length, rounds }]

  it('always lists the standard ones', () => {
    const shorts = abbreviationsFor(pattern([])).map((a) => a.short)
    expect(shorts).toEqual(['ch', 'sc', 'inc', 'dec', 'BLO', 'st(s)', 'rnd', 'FO'])
  })

  it('adds the others when the pattern uses them', () => {
    const shorts = abbreviationsFor(pattern(['Rnd 1: 6 sc in magic ring [6]', 'Rnd 2: (sc, inc) x3 [9]',
      'Ch 20 and join with a sl st into a ring'])).map((a) => a.short)
    expect(shorts).toEqual(expect.arrayContaining(['sl st', 'MR', '( ) x6', '[30]']))
  })
})
