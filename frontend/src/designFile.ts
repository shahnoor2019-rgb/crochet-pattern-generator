import type { BuilderPart, CustomProfile, PartPattern, PartYarn, ShapeType } from './types'
import { DEFAULT_YARN } from './yarn'
import type { Gauge, YarnChoice } from './yarn'
import { FIBERS, WEIGHTS } from './yarnData'

// What gets saved: a design (the whole project) or a custom shape, as stored in the library and
// in .crochet.json files. Both carry a schemaVersion; when the format changes, bump the version
// and add a step to UPGRADES so older saves and files still open.

export const DESIGN_SCHEMA = 1
export const SHAPE_SCHEMA = 1

// Everything needed to pick up a project where you left it
export interface ProjectState {
  projectSize: number
  yarn: YarnChoice
  ownGauge: Gauge                   // used when yarn.ownGauge is on
  parts: BuilderPart[]
  results: PartPattern[]            // the generated pattern
  notes: string[]                   // its assembly notes
  progress: Record<string, number>  // the row counter
  patternGauge: Gauge | null
  patternFor: string | null
}

export interface DesignData { schemaVersion: number; project: ProjectState }

export interface ShapeData {
  schemaVersion: number
  name: string
  width: number
  height: number
  color: string
  profile: CustomProfile
}

// A downloaded file: the data plus what the library shows about it
export interface DesignFile {
  format: 'crochet-design'
  name: string
  description: string
  tags: string[]
  exportedAt: string
  design: DesignData
}
export interface ShapeFile {
  format: 'crochet-shape'
  name: string
  exportedAt: string
  shape: ShapeData
}

export class FileError extends Error {}

// ---------- Upgrades: version n → n + 1 ----------

type Upgrade = (data: Record<string, unknown>) => Record<string, unknown>
const DESIGN_UPGRADES: Record<number, Upgrade> = {
  // e.g. 1: (d) => ({ ...d, schemaVersion: 2, project: { ...d.project, newField: 'default' } }),
}
const SHAPE_UPGRADES: Record<number, Upgrade> = {}

function upgrade(data: Record<string, unknown>, newest: number, steps: Record<number, Upgrade>, what: string) {
  const first = data.schemaVersion
  if (typeof first !== 'number' || !Number.isInteger(first) || first < 1) {
    throw new FileError(`This doesn't look like a saved ${what}: it has no version number.`)
  }
  if (first > newest) {
    throw new FileError(`This ${what} was made with a newer version of the app. Update the app to open it.`)
  }
  let upgraded = data
  let version = first
  while (version < newest) {
    const step = steps[version]
    if (!step) throw new FileError(`This ${what} is from an old version that can't be opened any more.`)
    upgraded = step(upgraded)
    version = upgraded.schemaVersion as number
  }
  return upgraded
}

// ---------- Checking ----------

const SHAPE_TYPES = new Set<ShapeType>(['sphere', 'oval', 'halfSphere', 'cylinder', 'cone', 'circle', 'rectangle'])
const WEIGHT_IDS = new Set<string>(WEIGHTS.map((w) => w.id))
const FIBER_IDS = new Set<string>(FIBERS.map((f) => f.id))
const MAX_PARTS = 500
const MAX_POINTS = 200

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v)
const size = (v: unknown) => isNumber(v) && v > 0 && v < 1000

function profileOf(v: unknown, where: string): CustomProfile {
  if (!isObject(v) || !Array.isArray(v.points)) throw new FileError(`${where} has no outline.`)
  if (v.points.length < 2 || v.points.length > MAX_POINTS) throw new FileError(`${where}'s outline has ${v.points.length} points.`)
  const points = v.points.map((p) => {
    if (!isObject(p) || !isNumber(p.x) || !isNumber(p.y)) throw new FileError(`${where}'s outline has a broken point.`)
    return { x: Math.min(1, Math.max(0, p.x)), y: Math.min(1, Math.max(0, p.y)) }
  })
  return { points, openTop: v.openTop === true, openBottom: v.openBottom === true }
}

function partYarnOf(v: unknown): PartYarn | undefined {
  if (!isObject(v)) return undefined
  if (!WEIGHT_IDS.has(v.weight as string) || !FIBER_IDS.has(v.fiber as string) || !size(v.hookMm)) return undefined
  return { weight: v.weight as PartYarn['weight'], fiber: v.fiber as PartYarn['fiber'], hookMm: v.hookMm as number }
}

function partOf(v: unknown, index: number): BuilderPart {
  const where = `Part ${index + 1}`
  if (!isObject(v)) throw new FileError(`${where} is broken.`)
  const name = typeof v.name === 'string' && v.name.trim() ? v.name.slice(0, 120) : where
  if (!SHAPE_TYPES.has(v.type as ShapeType)) throw new FileError(`${name} has an unknown shape.`)
  for (const key of ['x', 'y'] as const) if (!isNumber(v[key])) throw new FileError(`${name} has no position.`)
  if (!size(v.width) || !size(v.height)) throw new FileError(`${name} has an impossible size.`)
  if (!isColor(v.color)) throw new FileError(`${name} has no color.`)
  const kind = typeof v.kind === 'string' && v.kind ? v.kind : (v.type as string)
  const part: BuilderPart = {
    id: isNumber(v.id) ? v.id : index + 1,
    name, type: v.type as ShapeType, kind,
    x: v.x as number, y: v.y as number, width: v.width as number, height: v.height as number,
    rotation: isNumber(v.rotation) ? v.rotation : 0,
    depth: isNumber(v.depth) ? v.depth : 0,
    color: v.color as string,
  }
  if (isNumber(v.tiltX)) part.tiltX = v.tiltX
  if (isNumber(v.tiltY)) part.tiltY = v.tiltY
  if (kind === 'custom') part.profile = profileOf(v.profile, name)
  const yarn = partYarnOf(v.yarn)
  if (yarn) part.yarn = yarn
  return part
}

function gaugeOf(v: unknown): Gauge | null {
  return isObject(v) && size(v.stitchesPerInch) && size(v.rowsPerInch)
    ? { stitchesPerInch: v.stitchesPerInch as number, rowsPerInch: v.rowsPerInch as number } : null
}

function yarnOf(v: unknown): YarnChoice {
  if (!isObject(v)) return DEFAULT_YARN
  return {
    weight: WEIGHT_IDS.has(v.weight as string) ? v.weight as YarnChoice['weight'] : DEFAULT_YARN.weight,
    fiber: FIBER_IDS.has(v.fiber as string) ? v.fiber as YarnChoice['fiber'] : DEFAULT_YARN.fiber,
    hookMm: size(v.hookMm) ? v.hookMm as number : DEFAULT_YARN.hookMm,
    wpi: size(v.wpi) ? v.wpi as number : null,
    ownGauge: v.ownGauge === true,
  }
}

function resultsOf(v: unknown): PartPattern[] {
  if (!Array.isArray(v)) return []
  return v.filter((r): r is PartPattern => isObject(r) && typeof r.name === 'string' && Array.isArray(r.rounds)
    && r.rounds.every((x) => typeof x === 'string'))
}

// A design as read from the library or a file, checked, upgraded and with defaults filled in.
// Throws a FileError that says what's wrong, in words.
export function readDesign(raw: unknown): DesignData {
  if (!isObject(raw)) throw new FileError("This doesn't look like a saved design.")
  const data = upgrade(raw, DESIGN_SCHEMA, DESIGN_UPGRADES, 'design')
  const p = data.project
  if (!isObject(p)) throw new FileError("This doesn't look like a saved design: it has no project in it.")
  if (!Array.isArray(p.parts)) throw new FileError('This design has no parts list.')
  if (p.parts.length > MAX_PARTS) throw new FileError(`This design has ${p.parts.length} parts; the most is ${MAX_PARTS}.`)
  const parts = p.parts.map(partOf)
  // ids must be unique for selection and undo to work
  if (new Set(parts.map((x) => x.id)).size !== parts.length) parts.forEach((x, i) => { x.id = i + 1 })
  const progress: Record<string, number> = {}
  if (isObject(p.progress)) for (const [k, v] of Object.entries(p.progress)) if (isNumber(v) && v >= 0) progress[k] = v
  return {
    schemaVersion: DESIGN_SCHEMA,
    project: {
      projectSize: size(p.projectSize) ? p.projectSize as number : 8,
      yarn: yarnOf(p.yarn),
      ownGauge: gaugeOf(p.ownGauge) ?? { stitchesPerInch: 4, rowsPerInch: 4 },
      parts,
      results: resultsOf(p.results),
      notes: Array.isArray(p.notes) ? p.notes.filter((n): n is string => typeof n === 'string') : [],
      progress,
      patternGauge: gaugeOf(p.patternGauge),
      patternFor: typeof p.patternFor === 'string' ? p.patternFor : null,
    },
  }
}

export function readShape(raw: unknown): ShapeData {
  if (!isObject(raw)) throw new FileError("This doesn't look like a saved shape.")
  const data = upgrade(raw, SHAPE_SCHEMA, SHAPE_UPGRADES, 'shape')
  const name = typeof data.name === 'string' && data.name.trim() ? data.name.slice(0, 120) : 'Custom shape'
  if (!size(data.width) || !size(data.height)) throw new FileError(`${name} has an impossible size.`)
  return {
    schemaVersion: SHAPE_SCHEMA, name,
    width: data.width as number, height: data.height as number,
    color: isColor(data.color) ? data.color : '#b7a3d9',
    profile: profileOf(data.profile, name),
  }
}

// ---------- Files ----------

export const FILE_EXTENSION = '.crochet.json'
const MAX_FILE_BYTES = 2_000_000

export function designFile(name: string, description: string, tags: string[], design: DesignData): DesignFile {
  return { format: 'crochet-design', name, description, tags, exportedAt: new Date().toISOString(), design }
}
export function shapeFile(shape: ShapeData): ShapeFile {
  return { format: 'crochet-shape', name: shape.name, exportedAt: new Date().toISOString(), shape }
}

export type ImportedFile =
  | { format: 'crochet-design'; name: string; description: string; tags: string[]; design: DesignData }
  | { format: 'crochet-shape'; name: string; shape: ShapeData }

const cleanTags = (v: unknown) => (Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string').slice(0, 15) : [])

// A .crochet.json file's text, checked. Throws a FileError with a friendly message if it's broken.
export function readFile(text: string): ImportedFile {
  if (text.length > MAX_FILE_BYTES) throw new FileError('This file is too big to be a crochet design.')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new FileError(`This file isn't a ${FILE_EXTENSION} file, or it got damaged.`)
  }
  if (!isObject(raw)) throw new FileError("This file doesn't contain a design or a shape.")
  const name = (fallback: string) => (typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 120) : fallback)
  if (raw.format === 'crochet-design') {
    return {
      format: 'crochet-design', name: name('Imported design'),
      description: typeof raw.description === 'string' ? raw.description.slice(0, 2000) : '',
      tags: cleanTags(raw.tags), design: readDesign(raw.design),
    }
  }
  if (raw.format === 'crochet-shape') {
    const shape = readShape(raw.shape)
    return { format: 'crochet-shape', name: name(shape.name), shape: { ...shape, name: name(shape.name) } }
  }
  throw new FileError("This file doesn't contain a design or a shape.")
}

// Download as a file
export function download(file: DesignFile | ShapeFile) {
  const safe = file.name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') || 'crochet'
  const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${safe}${FILE_EXTENSION}`
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Ask for a file and read it (null if none was picked)
export function pickFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = `${FILE_EXTENSION},.json,application/json`
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) return resolve(null)
      if (file.size > MAX_FILE_BYTES) return reject(new FileError('This file is too big to be a crochet design.'))
      file.text().then(resolve, () => reject(new FileError("Couldn't read that file.")))
    }
    input.click()
  })
}
