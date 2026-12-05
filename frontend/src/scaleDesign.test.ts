import { describe, expect, it } from 'vitest'
import fixture from './limits.fixture.json'
import {
  boundsOf, broughtBack, canvasFor, centeredOn, minScale, partsOffCanvas, scaleAbout, scaleBy, scaleToHeight, sizedFor,
  smallestCanvas,
} from './scaleDesign'
import { isTooSmall, limitsOf } from './sizeLimits'
import type { LimitsTable, PartLimits } from './sizeLimits'
import { partsOf, TEMPLATES } from './templates'
import type { BuilderPart } from './types'
import { DEFAULT_YARN, estimateGauge, sizeFactor } from './yarn'

interface FixtureYarn { yarn: string; gauge: { stitchesPerInch: number; rowsPerInch: number }; limits: Record<string, PartLimits> }
const yarns = (fixture as unknown as { yarns: FixtureYarn[] }).yarns
const tableFor = (name: string): LimitsTable => {
  const y = yarns.find((y) => y.yarn === name)!
  return { gauge: y.gauge, parts: y.limits, notCrocheted: ['safetyEye', 'sleepyEye', 'stitchedNose'] }
}
const limitsIn = (name: string) => {
  const table = tableFor(name)
  return (p: BuilderPart) => limitsOf(table, p)
}
const noLimits = () => null

const WORSTED = estimateGauge(DEFAULT_YARN)
const JUMBO = tableFor('jumbo acrylic').gauge

const part = (over: Partial<BuilderPart>): BuilderPart => ({
  id: 1, name: 'Ball', type: 'sphere', kind: 'roundHead', x: 4, y: 4, width: 2, height: 2, rotation: 0, depth: 0,
  color: '#d9a184', ...over,
})

const bear = () => partsOf(TEMPLATES.find((t) => t.id === 'bear')!)
const bearIn = (name: string) => sizedFor(bear(), sizeFactor(WORSTED, tableFor(name).gauge), limitsIn(name))

// Each part's offset from the first part, divided by the design's height: unchanged by scaling or moving
const layout = (parts: BuilderPart[]) => {
  const h = boundsOf(parts)!.height
  return parts.map((p) => [(p.x - parts[0].x) / h, (p.y - parts[0].y) / h, p.width / h])
}

describe('the design box', () => {
  it('covers every part, rotation included', () => {
    const b = boundsOf([part({ x: 2, y: 3, width: 2, height: 1 }), part({ x: 6, y: 5, width: 2, height: 4, rotation: 90 })])!
    expect(b.minX).toBe(1)
    expect(b.maxX).toBeCloseTo(8)  // turned 90°: 4 wide
    expect(b.minY).toBe(2.5)
    expect(b.maxY).toBeCloseTo(6)
    expect(b.cx).toBeCloseTo(4.5)
    expect(b.cy).toBeCloseTo(4.25)
  })

  it('is null for an empty design', () => {
    expect(boundsOf([])).toBeNull()
  })
})

describe('scaling around a point', () => {
  it('scales positions from the center, and sizes and depth by the factor', () => {
    const [p] = scaleAbout([part({ x: 6, y: 2, width: 2, height: 3, depth: 0.5, rotation: 30, tiltX: 15 })], 0.5, { x: 4, y: 4 })
    expect(p).toMatchObject({ x: 5, y: 3, width: 1, height: 1.5, depth: 0.25, rotation: 30, tiltX: 15 })
  })

  it('puts safety eyes on the nearest size you can buy', () => {
    const eye = part({ kind: 'safetyEye', type: 'circle', width: 0.47, height: 0.47 }) // 12 mm
    const [big] = scaleAbout([eye], 1.5, { x: 4, y: 4 })   // 17.9 mm -> 18 mm
    expect(big.width).toBeCloseTo(18 / 25.4, 3)
    expect(big.height).toBe(big.width)
    const [tiny] = scaleAbout([eye], 0.1, { x: 4, y: 4 })  // never below 6 mm
    expect(tiny.width).toBeCloseTo(6 / 25.4, 3)
  })

  it('changes nothing at 1', () => {
    const parts = [part({})]
    expect(scaleAbout(parts, 1, { x: 0, y: 0 })).toBe(parts)
  })
})

describe('the canvas', () => {
  it('fits the design with some room, in whole inches', () => {
    expect(canvasFor([part({ width: 4, height: 6.2 })])).toBe(8) // 6.2 × 1.25 = 7.75
    expect(smallestCanvas([part({ width: 4, height: 6.2 })])).toBe(7)
    expect(canvasFor([])).toBe(8)
  })

  it('centers the design without changing how parts sit together', () => {
    const parts = [part({ x: 14, y: 20 }), part({ id: 2, x: 15, y: 22, width: 1, height: 1 })]
    const centered = centeredOn(parts, 10)
    const b = boundsOf(centered)!
    expect(b.cx).toBeCloseTo(5)
    expect(b.cy).toBeCloseTo(5)
    expect(centered[1].x - centered[0].x).toBeCloseTo(1)
    expect(centered[1].y - centered[0].y).toBeCloseTo(2)
  })
})

describe('Project size: scaling the design to a finished height', () => {
  it('takes a ~25 in bear down to 6 in, centered on a canvas that fits it', () => {
    const big = bearIn('jumbo acrylic')
    expect(big.height).toBeGreaterThan(12)
    // as reported: the canvas was set to 6 in while the parts stayed big, so the head sat off the canvas
    expect(partsOffCanvas(big.parts, 6).length).toBeGreaterThan(0)

    const plan = scaleToHeight(big.parts, 6, limitsIn('medium acrylic'))!
    expect(plan.limited).toBe(false)
    expect(plan.height).toBeCloseTo(6, 1)
    expect(plan.canvasSize).toBe(8)
    expect(partsOffCanvas(plan.parts, plan.canvasSize)).toEqual([])
    const b = boundsOf(plan.parts)!
    expect(b.cx).toBeCloseTo(plan.canvasSize / 2, 2)
    expect(b.cy).toBeCloseTo(plan.canvasSize / 2, 2)
    expect(b.minX).toBeGreaterThanOrEqual(0)
    expect(b.maxY).toBeLessThanOrEqual(plan.canvasSize)
  })

  it('keeps every part in proportion', () => {
    const parts = bear()
    const plan = scaleToHeight(parts, 15, noLimits)!
    const before = layout(parts)
    layout(plan.parts).forEach((row, i) => {
      if (parts[i].kind === 'safetyEye') return // eyes go to a size you can buy
      row.forEach((v, j) => expect(v).toBeCloseTo(before[i][j], 2))
    })
  })

  it('scales depth too, so the 3D preview keeps its shape', () => {
    const parts = [part({ depth: 0.4 }), part({ id: 2, x: 6, depth: -0.2 })]
    const plan = scaleBy(parts, 2, noLimits)!
    expect(plan.parts.map((p) => p.depth)).toEqual([0.8, -0.4])
  })

  it("stops at the smallest size the yarn can make, and says which parts stopped it", () => {
    const parts = bear()
    const limits = limitsIn('jumbo acrylic')
    const plan = scaleToHeight(parts, 1, limits)!
    expect(plan.limited).toBe(true)
    expect(plan.height).toBeGreaterThan(1)
    expect(plan.limitedBy.length).toBeGreaterThan(0)
    expect(plan.factor).toBeCloseTo(minScale(parts, limits), 3)
    // nothing that was fine before is too small now
    const wasFine = new Set(parts.filter((p) => !isTooSmall(limits(p), p.width, p.height)).map((p) => p.id))
    for (const p of plan.parts.filter((p) => wasFine.has(p.id))) {
      expect(isTooSmall(limits(p), p.width, p.height), p.name).toBe(false)
    }
  })

  it("doesn't let a part that's already too small stop the rest from shrinking, and never grows when shrinking", () => {
    const limits = limitsIn('medium acrylic')
    const tiny = part({ id: 2, name: 'Tiny ear', kind: 'roundEar', type: 'oval', width: 0.05, height: 0.05 })
    expect(isTooSmall(limits(tiny), tiny.width, tiny.height)).toBe(true)
    const plan = scaleBy([part({ width: 8, height: 8 }), tiny], 0.5, limits)!
    expect(plan.factor).toBe(0.5)
    expect(plan.limited).toBe(false)

    const atMinimum = scaleBy([part({ width: 8, height: 8 })], 0.5, limitsIn('jumbo acrylic'))!
    expect(atMinimum.factor).toBeLessThanOrEqual(1)
  })

  it('comes back to the same design when scaled up and down again', () => {
    const parts = bear()
    const there = scaleBy(parts, 3, noLimits)!
    const back = scaleBy(there.parts, 1 / 3, noLimits)!
    const original = layout(parts)
    layout(back.parts).forEach((row, i) => {
      if (parts[i].kind === 'safetyEye') return
      row.forEach((v, j) => expect(v).toBeCloseTo(original[i][j], 2))
    })
    expect(back.height).toBeCloseTo(boundsOf(parts)!.height, 1)
  })

  it('does nothing for an empty design', () => {
    expect(scaleToHeight([], 6, noLimits)).toBeNull()
    expect(scaleBy([], 2, noLimits)).toBeNull()
  })
})

describe('templates sized for the yarn', () => {
  it('are drawn for worsted acrylic, the default yarn', () => {
    expect(TEMPLATES.every((t) => t.gauge.stitchesPerInch === WORSTED.stitchesPerInch
      && t.gauge.rowsPerInch === WORSTED.rowsPerInch)).toBe(true)
  })

  it('come out at their usual size in worsted', () => {
    const sized = bearIn('medium acrylic')
    expect(sized.grownBy).toBe(1)
    expect(sized.height).toBeCloseTo(boundsOf(bear())!.height, 1)
    expect(sized.canvasSize).toBe(8)
  })

  it('come out bigger in thicker yarn and smaller in thinner yarn, with every part crochetable', () => {
    const heights = ['superFine acrylic', 'medium acrylic', 'bulky acrylic', 'jumbo acrylic'].map((name) => {
      const sized = bearIn(name)
      const limits = limitsIn(name)
      expect(sized.parts.filter((p) => isTooSmall(limits(p), p.width, p.height)).map((p) => p.name), name).toEqual([])
      expect(partsOffCanvas(sized.parts, sized.canvasSize), name).toEqual([])
      return sized.height
    })
    expect(heights).toEqual([...heights].sort((a, b) => a - b))
    expect(heights[0]).toBeLessThan(4)
    expect(heights[3]).toBeGreaterThan(12)
  })
})

describe('changing the yarn', () => {
  it('rescales a jumbo bear back to about its usual worsted size', () => {
    const big = bearIn('jumbo acrylic')
    const plan = scaleBy(big.parts, sizeFactor(JUMBO, WORSTED), limitsIn('medium acrylic'))!
    const usual = boundsOf(bear())!.height
    expect(plan.height).toBeGreaterThan(usual * 0.9)
    expect(plan.height).toBeLessThan(usual * 1.3) // a little bigger only if jumbo had to grow it
    expect(plan.canvasSize).toBeLessThanOrEqual(10)
  })
})

describe('parts off the canvas', () => {
  it('finds parts with nothing on the canvas', () => {
    const parts = [part({ name: 'Body', x: 3, y: 3 }), part({ id: 2, name: 'Head', x: 15, y: 3 }), part({ id: 3, name: 'Edge', x: 6.5, y: 3 })]
    expect(partsOffCanvas(parts, 6).map((p) => p.name)).toEqual(['Head']) // the edge one still pokes in
  })

  it('brings them back, keeping how the parts sit together', () => {
    const parts = [part({ x: 3, y: 3 }), part({ id: 2, x: 15, y: 3 })]
    const back = broughtBack(parts, 6)
    expect(back.canvasSize).toBeGreaterThanOrEqual(14) // the design is 14 in wide: the canvas grows
    expect(partsOffCanvas(back.parts, back.canvasSize)).toEqual([])
    expect(back.parts[1].x - back.parts[0].x).toBeCloseTo(12)

    const fits = broughtBack([part({ x: -5, y: 3 })], 8)
    expect(fits.canvasSize).toBe(8) // fits already: only moved
    expect(fits.parts[0]).toMatchObject({ x: 4, y: 4 })
  })
})
