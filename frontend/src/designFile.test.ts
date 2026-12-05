import { describe, expect, it } from 'vitest'
import { DESIGN_SCHEMA, FileError, designFile, readDesign, readFile, readShape, shapeFile } from './designFile'
import type { DesignData } from './designFile'
import { partsOf, TEMPLATES } from './templates'
import { DEFAULT_YARN } from './yarn'

const bear = partsOf(TEMPLATES.find((t) => t.id === 'bear')!)
const design: DesignData = {
  schemaVersion: DESIGN_SCHEMA,
  project: {
    projectSize: 8, yarn: { ...DEFAULT_YARN, weight: 'bulky' }, ownGauge: { stitchesPerInch: 4, rowsPerInch: 4 },
    parts: [...bear, { id: 99, name: 'Tail', type: 'oval', kind: 'custom', x: 1, y: 1, width: 1, height: 1.5,
      rotation: 10, depth: -0.5, tiltX: 20, color: '#b7a3d9',
      profile: { points: [{ x: 0, y: 0 }, { x: 1, y: 0.5 }, { x: 0, y: 1 }], openTop: false, openBottom: true },
      yarn: { weight: 'fine', fiber: 'cotton', hookMm: 2.75 } }],
    results: [{ name: 'Head', type: 'sphere', totalRounds: 2, rounds: ['Rnd 1: 6 sc in a magic ring [6]', 'Rnd 2: inc x6 [12]'] }],
    notes: ['Sew the head to the body.'],
    progress: { '0-Head': 1 },
    patternGauge: { stitchesPerInch: 3, rowsPerInch: 3.5 },
    patternFor: 'abc',
  },
}
const shape = { schemaVersion: 1, name: 'Bell', width: 2, height: 2.5, color: '#b7a3d9',
  profile: { points: [{ x: 0, y: 0 }, { x: 0.9, y: 0.6 }, { x: 0, y: 1 }], openTop: false, openBottom: true } }

const expectError = (f: () => unknown, words: string) => {
  try {
    f()
  } catch (e) {
    expect(e).toBeInstanceOf(FileError)
    expect((e as Error).message).toContain(words)
    return
  }
  throw new Error('expected a FileError')
}

describe('saved designs', () => {
  it('keep everything: parts, custom shapes, depth, tilt, colors, part yarns, pattern and progress', () => {
    expect(readDesign(JSON.parse(JSON.stringify(design)))).toEqual(design)
  })

  it('fill in what older saves are missing', () => {
    const old = { schemaVersion: 1, project: { parts: [{ name: 'Body', type: 'oval', x: 4, y: 4, width: 3, height: 3.5, color: '#d9a184' }] } }
    const read = readDesign(old)
    expect(read.project.parts[0]).toMatchObject({ kind: 'oval', depth: 0, rotation: 0, id: 1 })
    expect(read.project.yarn).toEqual(DEFAULT_YARN)
    expect(read.project.results).toEqual([])
    expect(read.project.progress).toEqual({})
  })

  it('renumber parts whose ids clash', () => {
    const twins = { schemaVersion: 1, project: { parts: [bear[0], { ...bear[1], id: bear[0].id }] } }
    const ids = readDesign(twins).project.parts.map((p) => p.id)
    expect(new Set(ids).size).toBe(2)
  })

  it('refuse newer versions and broken data, saying why', () => {
    expectError(() => readDesign({ ...design, schemaVersion: 99 }), 'newer version')
    expectError(() => readDesign({ project: design.project }), 'no version')
    expectError(() => readDesign({ schemaVersion: 1 }), 'no project')
    expectError(() => readDesign({ schemaVersion: 1, project: { parts: [{ ...bear[0], width: -2 }] } }), 'impossible size')
    expectError(() => readDesign({ schemaVersion: 1, project: { parts: [{ ...bear[0], type: 'blob' }] } }), 'unknown shape')
    expectError(() => readDesign({ schemaVersion: 1, project: { parts: [{ ...design.project.parts.at(-1), profile: undefined }] } }), 'no outline')
  })
})

describe('saved shapes', () => {
  it('keep their outline and settings', () => {
    expect(readShape(shape)).toEqual(shape)
  })

  it('need an outline and a size', () => {
    expectError(() => readShape({ ...shape, profile: { points: [] } }), 'outline')
    expectError(() => readShape({ ...shape, height: 0 }), 'impossible size')
  })
})

describe('.crochet.json files', () => {
  it('round-trip a design with its name, description and tags', () => {
    const file = readFile(JSON.stringify(designFile('Bear', 'A soft bear', ['gift'], design)))
    expect(file).toMatchObject({ format: 'crochet-design', name: 'Bear', description: 'A soft bear', tags: ['gift'] })
    if (file.format === 'crochet-design') expect(file.design).toEqual(design)
  })

  it('round-trip a shape', () => {
    const file = readFile(JSON.stringify(shapeFile(shape)))
    expect(file.format).toBe('crochet-shape')
    if (file.format === 'crochet-shape') expect(file.shape).toEqual(shape)
  })

  it('give a friendly error for broken or unrelated files', () => {
    expectError(() => readFile('{"format": "crochet-design", "name": "Bear", "design": {'), 'damaged')
    expectError(() => readFile('{"hello": "world"}'), "doesn't contain a design or a shape")
    expectError(() => readFile('[1, 2, 3]'), "doesn't contain")
    expectError(() => readFile(JSON.stringify({ format: 'crochet-design', design: { schemaVersion: 1 } })), 'no project')
  })
})
