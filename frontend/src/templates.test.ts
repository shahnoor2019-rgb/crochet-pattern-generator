import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { assemblyNotes } from './assembly'
import { SEWN_IN, attach } from './attach'
import type { Attachment } from './attach'
import { PRESETS } from './library'
import { partQuaternion } from './pose3d'
import { solidOf, surfaceAt } from './shape3d'
import type { Vec } from './shape3d'
import { placeParts } from './surface'
import { DEFAULT_TEMPLATE, partsOf, TEMPLATES } from './templates'
import type { BuilderPart, PartPattern } from './types'

const TOUCH = 0.03 // inches: closer than this counts as touching
const GRID = 14    // samples along each side of a part's box

// Every part as it sits in the 3D preview: its solid, and a way in and out of its own frame
function inScene(parts: BuilderPart[], size: number) {
  const placements = placeParts(parts, size)
  return parts.map((part) => {
    const placement = placements.get(part.id)!
    const q = partQuaternion(part, placement)
    const inverse = q.clone().invert()
    const at = new THREE.Vector3(...placement.position)
    return {
      part,
      solid: solidOf(part, placement),
      toWorld: (p: Vec) => new THREE.Vector3(...p).applyQuaternion(q).add(at),
      toLocal: (p: THREE.Vector3) => p.clone().sub(at).applyQuaternion(inverse).toArray() as Vec,
    }
  })
}

type Placed = ReturnType<typeof inScene>[number]

// Points spread through a part's volume, in 3D
function samples(a: Placed) {
  const { min, max, contains } = a.solid
  const points: THREE.Vector3[] = []
  for (let i = 0; i <= GRID; i++) for (let j = 0; j <= GRID; j++) for (let k = 0; k <= GRID; k++) {
    const p: Vec = [0, 1, 2].map((n) => min[n] + ((max[n] - min[n]) * [i, j, k][n]) / GRID) as Vec
    if (contains(p)) points.push(a.toWorld(p))
  }
  return points
}

const NUDGES = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  .map((v) => new THREE.Vector3(...v).multiplyScalar(TOUCH))

const touches = (points: THREE.Vector3[], b: Placed) =>
  points.some((p) => NUDGES.some((n) => b.solid.contains(b.toLocal(p.clone().add(n)))))

// The parts that don't touch any other part
function floating(parts: BuilderPart[], size: number) {
  const scene = inScene(parts, size)
  return scene
    .filter((a) => {
      const points = samples(a)
      return !scene.some((b) => b !== a && touches(points, b))
    })
    .map((a) => a.part.name)
}

describe('templates', () => {
  for (const template of TEMPLATES) {
    it(`${template.name}: every part touches another part in 3D`, () => {
      expect(floating(template.parts, template.projectSize)).toEqual([])
    })

    it(`${template.name}: left and right parts come in mirrored pairs`, () => {
      for (const left of template.parts.filter((p) => p.name.startsWith('Left '))) {
        const right = template.parts.find((p) => p.name === left.name.replace('Left', 'Right'))
        expect(right, `${left.name} has a right one`).toBeDefined()
        expect(right!.x).toBeCloseTo(template.projectSize - left.x, 2)
        expect(right!.y).toBe(left.y)
        expect(right!.depth).toBe(left.depth)
      }
    })
  }

  // Stand-in patterns, so the notes can be checked without the backend: round parts grow,
  // stay the same, then shrink, about 4 rounds and 4 stitches to the inch
  const patterns = (parts: BuilderPart[]): PartPattern[] => parts.map((p) => {
    const count = Math.max(3, Math.round(p.height * 4 * 1.3))
    const widest = Math.max(6, Math.round((Math.PI * p.width * 4) / 6) * 6)
    const rounds = Array.from({ length: count }, (_, i) => {
      const sts = Math.min(widest, 6 * (i + 1), 6 * (count - i))
      return `Rnd ${i + 1}: sc around [${Math.max(6, sts)}]`
    })
    return { name: p.name, type: p.type, totalRounds: count, rounds }
  })

  for (const template of TEMPLATES) {
    it(`${template.name}: assembly notes put each piece in the right place`, () => {
      const notes = assemblyNotes(template.parts, patterns(template.parts))
      const about = (name: string) => notes.filter((n) => n.includes(` ${name} `) || n.includes(` ${name} (`))
      for (const part of template.parts) {
        const [note] = about(part.name)
        const side = part.name.startsWith('Left') ? 'left' : 'right'
        if (/^(Left|Right) (arm|wing)$/.test(part.name)) expect(note).toMatch(new RegExp(`to Body .* on the ${side} side`))
        if (/^(Left|Right) (leg|foot)$/.test(part.name)) {
          expect(note).toMatch(/to (the bottom of )?Body/)
          expect(note).not.toMatch(/back/)
          if (!note.includes('bottom of Body')) expect(note).toMatch(new RegExp(`${side} of the center front`))
        }
        if (/^(Left|Right) ear$/.test(part.name)) expect(note).toMatch(new RegExp(`to Head .* ${side} of the center front`))
        if (part.name === 'Tail') expect(note).toMatch(/to Body .* center back/)
      }
    })
  }

  it('notices a part that floats', () => {
    const bear = TEMPLATES.find((t) => t.id === 'bear')!
    const parts = bear.parts.map((p) => (p.name === 'Left arm' ? { ...p, depth: p.depth + 1.5 } : p))
    expect(floating(parts, bear.projectSize)).toEqual(['Left arm'])
  })
})

// The welcome, the Templates menu and "Start a new project" all show TEMPLATES, and a new visitor
// who closes the welcome gets DEFAULT_TEMPLATE
describe('starting a project', () => {
  it('offers Bear, Duck, Cat and Dog, in that order', () => {
    expect(TEMPLATES.map((t) => t.name)).toEqual(['Bear', 'Duck', 'Cat', 'Dog'])
  })

  it('starts new visitors with the full Bear template, arms and legs included', () => {
    expect(DEFAULT_TEMPLATE).toBe(TEMPLATES.find((t) => t.id === 'bear'))
    const names = partsOf(DEFAULT_TEMPLATE).map((p) => p.name)
    expect(names).toEqual(expect.arrayContaining(['Head', 'Body', 'Left arm', 'Right arm', 'Left leg', 'Right leg']))
  })

  it('gives a fresh copy, so editing the canvas never changes the template', () => {
    const copy = partsOf(DEFAULT_TEMPLATE)
    copy[0].width += 5
    expect(DEFAULT_TEMPLATE.parts[0].width).not.toBe(copy[0].width)
  })
})

describe('attach', () => {
  const SIZE = 8
  const of = (kind: string, name: string, extra: Partial<BuilderPart> = {}): BuilderPart => {
    const preset = PRESETS.find((p) => p.kind === kind)!
    return { id: 0, name, kind, type: preset.type, x: 4, y: 4, width: preset.width, height: preset.height,
      color: preset.color, rotation: 0, depth: 0, ...extra }
  }
  const ARM: Attachment = { height: 0.76, around: -72, lean: { out: 0.55, up: -1, forward: 0.3 } }

  // How deep the arm's sewn end is inside the body, straight in from the surface
  function sunk(body: BuilderPart, arm: BuilderPart) {
    const scene = inScene([{ ...body, id: 1 }, { ...arm, id: 2 }], SIZE)
    const [x, y, z] = scene[0].toLocal(scene[1].toWorld([0, arm.height / 2, 0]))
    const height = y / body.height + 0.5
    const { point, normal } = surfaceAt(body, height, Math.atan2(x, z) * (180 / Math.PI))
    // in from the surface sideways, turned onto the normal
    const radial = Math.hypot(point[0], point[2]) - Math.hypot(x, z)
    return { inside: scene[0].solid.contains([x, y, z]), depth: radial * Math.hypot(normal[0], normal[2]) }
  }

  for (const [label, body] of [
    ['an egg body', of('eggBody', 'Body')],
    ['a big pear body', of('pearBody', 'Body', { width: 4, height: 4.5 })],
    ['a small round body', of('sphere', 'Body', { width: 1.5, height: 1.5, x: 3, y: 5, depth: 0.4 })],
    ['a turned oval body', of('oval', 'Body', { width: 2, height: 3, rotation: 20 })],
  ] as const) {
    it(`sews an arm's open end into ${label}`, () => {
      const arm = of('arm', 'Arm')
      const placed = { ...arm, ...attach(arm, body, SIZE, ARM) }
      const { inside, depth } = sunk(body, placed)
      expect(inside).toBe(true)
      // 15-25% of the arm's width
      expect(depth).toBeGreaterThan(0.15 * arm.width)
      expect(depth).toBeLessThan(0.25 * arm.width)
      expect(depth).toBeCloseTo(SEWN_IN * arm.width, 2)
      expect(floating([{ ...body, id: 1 }, { ...placed, id: 2 }], SIZE)).toEqual([])
    })
  }
})
