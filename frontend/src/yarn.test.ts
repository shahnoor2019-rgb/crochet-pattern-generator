import { describe, expect, it } from 'vitest'
import { TEMPLATES } from './templates'
import type { BuilderPart } from './types'
import {
  checkCombo, colorName, describeGauge, designSize, estimateGauge, hookLabel, shoppingList, sizeFactor,
  suggestHook, surfaceArea, weightFromWpi, weightsForHook,
} from './yarn'
import { HOOKS, WEIGHTS } from './yarnData'
import type { WeightId } from './yarnData'

const yarn = (weight: WeightId, hookMm: number, fiber: 'acrylic' | 'chenille' | 'cotton' = 'acrylic') =>
  ({ weight, fiber, hookMm, wpi: null })

describe('gauge estimate', () => {
  it('gives a typical amigurumi gauge for worsted acrylic on a 3.5 mm hook', () => {
    const g = estimateGauge(yarn('medium', 3.5))
    expect(g.stitchesPerInch).toBeGreaterThanOrEqual(5)
    expect(g.stitchesPerInch).toBeLessThanOrEqual(6)
    expect(g.rowsPerInch).toBeGreaterThan(g.stitchesPerInch) // sc rounds are a bit shorter than wide
  })

  it('gets fewer stitches per inch with a bigger hook or thicker yarn', () => {
    expect(estimateGauge(yarn('medium', 5)).stitchesPerInch).toBeLessThan(estimateGauge(yarn('medium', 3.5)).stitchesPerInch)
    const order = WEIGHTS.map((w) => estimateGauge(yarn(w.id, suggestHook(w.id))).stitchesPerInch)
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeLessThan(order[i - 1])
  })

  it('makes chenille stitches bigger than acrylic of the same weight', () => {
    expect(estimateGauge(yarn('bulky', 5, 'chenille')).stitchesPerInch)
      .toBeLessThan(estimateGauge(yarn('bulky', 5)).stitchesPerInch)
  })

  it('is tighter than the gauge on the yarn label (Craft Yarn Council sc per 4 in)', () => {
    // the lowest sc count per 4 inches on the CYC chart, worked on the label hook
    const label: Partial<Record<WeightId, number>> = { superFine: 21, fine: 16, light: 12, medium: 11, bulky: 8, superBulky: 7 }
    for (const [id, low] of Object.entries(label) as [WeightId, number][]) {
      expect(estimateGauge(yarn(id, suggestHook(id))).stitchesPerInch * 4).toBeGreaterThan(low)
    }
  })

  it('uses a measured wraps per inch for the strand thickness', () => {
    const thin = estimateGauge({ ...yarn('medium', 4), wpi: 12 })
    const thick = estimateGauge({ ...yarn('medium', 4), wpi: 8 })
    expect(thick.stitchesPerInch).toBeLessThan(thin.stitchesPerInch)
  })

  it('rounds to quarters and reads naturally', () => {
    const g = estimateGauge(yarn('medium', 4))
    expect((g.stitchesPerInch * 4) % 1).toBe(0)
    expect(describeGauge({ stitchesPerInch: 5, rowsPerInch: 5.5 })).toBe('about 5 sc and 5.5 rows per inch')
    expect(describeGauge({ stitchesPerInch: 4.25, rowsPerInch: 4.75 })).toBe('about 4.25 sc and 4.75 rows per inch')
  })
})

describe('hook and yarn matching', () => {
  it('suggests a hook smaller than the label range for every weight', () => {
    for (const w of WEIGHTS) {
      const hook = suggestHook(w.id)
      expect(HOOKS.some((h) => h.mm === hook)).toBe(true)
      expect(hook).toBeGreaterThanOrEqual(w.amigurumi[0])
      expect(hook).toBeLessThanOrEqual(w.amigurumi[1])
      expect(hook).toBeLessThan((w.label[0] + w.label[1]) / 2)
    }
  })

  it('works both ways: the suggested hook suits the yarn it was picked for', () => {
    for (const w of WEIGHTS) expect(weightsForHook(suggestHook(w.id))).toContain(w.id)
  })

  it('suggests yarn weights for a hook', () => {
    expect(weightsForHook(3.5)).toEqual(expect.arrayContaining(['light', 'medium']))
    expect(weightsForHook(7)).toEqual(['superBulky'])
    expect(weightsForHook(30)).toEqual(['jumbo']) // nothing fits: the closest
  })

  it('warns when a combination is too loose for stuffing, or very tight', () => {
    expect(checkCombo('medium', 3.75).level).toBe('ok')
    expect(checkCombo('medium', 5.5).level).toBe('loose')
    expect(checkCombo('medium', 5.5).message).toMatch(/stuffing/)
    expect(checkCombo('bulky', 3).level).toBe('tight')
  })

  it('maps wraps per inch to a weight', () => {
    expect(weightFromWpi(35)).toBe('lace')
    expect(weightFromWpi(16)).toBe('fine')
    expect(weightFromWpi(13)).toBe('light')
    expect(weightFromWpi(10)).toBe('medium')
    expect(weightFromWpi(8)).toBe('bulky')
    expect(weightFromWpi(5)).toBe('superBulky')
    expect(weightFromWpi(3)).toBe('jumbo')
  })

  it('names hooks in mm and US sizes', () => {
    expect(hookLabel(3.5)).toBe('3.5 mm (US E-4)')
    expect(hookLabel(3)).toBe('3 mm')
  })
})

describe('finished size', () => {
  it('grows when the same stitches are worked at a looser gauge', () => {
    const g = { stitchesPerInch: 5, rowsPerInch: 5.5 }
    expect(sizeFactor(g, g)).toBe(1)
    expect(sizeFactor(g, { stitchesPerInch: 2.5, rowsPerInch: 2.75 })).toBeCloseTo(2)
  })

  it('measures a design from its parts', () => {
    const bear = TEMPLATES.find((t) => t.id === 'bear')!
    const { height } = designSize(bear.parts)
    expect(height).toBeGreaterThan(6)
    expect(height).toBeLessThan(8)
  })
})

describe('yarn amounts', () => {
  const part = (extra: Partial<BuilderPart>): BuilderPart => ({ id: 1, name: 'Ball', kind: 'sphere', type: 'sphere',
    x: 4, y: 4, width: 2, height: 2, color: '#b98a5e', rotation: 0, depth: 0, ...extra })

  it('measures surface areas', () => {
    expect(surfaceArea(part({}))).toBeCloseTo(4 * Math.PI, 0) // a 2 in ball: 4πr²
    expect(surfaceArea(part({ kind: 'circle', type: 'circle' }))).toBeCloseTo(Math.PI, 2)
    expect(surfaceArea(part({ kind: 'halfSphere', type: 'halfSphere', height: 1 }))).toBeCloseTo(2 * Math.PI, 0)
    expect(surfaceArea(part({ kind: 'safetyEye', type: 'circle', width: 0.35, height: 0.35 }))).toBe(0)
  })

  it('makes a shopping list per color, rounded up with extra, with safety eyes', () => {
    const bear = TEMPLATES.find((t) => t.id === 'bear')!
    const list = shoppingList(bear.parts, estimateGauge(yarn('medium', 3.75)))
    const names = list.yarn.map((y) => y.name)
    expect(names).toEqual(['Brown', 'Cream', 'Dark brown'])
    for (const item of list.yarn) expect(item.yards % 5).toBe(0)
    // a 6-7 inch worsted bear takes roughly 80-150 yards of its main color
    expect(list.yarn[0].yards).toBeGreaterThan(70)
    expect(list.yarn[0].yards).toBeLessThan(160)
    expect(list.safetyEyes).toEqual([{ mm: 12, count: 2 }])
  })

  it('needs more yarn for a bigger design or a looser gauge', () => {
    const small = shoppingList([part({})], { stitchesPerInch: 5, rowsPerInch: 5.5 }).yarn[0].yards
    expect(shoppingList([part({ width: 4, height: 4 })], { stitchesPerInch: 5, rowsPerInch: 5.5 }).yarn[0].yards).toBeGreaterThan(small)
  })

  it('names the template colors', () => {
    expect(colorName('#b98a5e')).toBe('Brown')
    expect(colorName('#f1dcc0')).toBe('Cream')
    expect(colorName('#8a5a35')).toBe('Brown')
    expect(colorName('#3b2a24')).toBe('Dark brown')
    expect(colorName('#d6a46a')).toBe('Tan')
    expect(colorName('#f6d84c')).toBe('Yellow')
    expect(colorName('#f0922b')).toBe('Orange')
    expect(colorName('#9e9a94')).toBe('Gray')
    expect(colorName('#e8939f')).toBe('Pink')
    expect(colorName('#1d1714')).toBe('Black')
  })
})
