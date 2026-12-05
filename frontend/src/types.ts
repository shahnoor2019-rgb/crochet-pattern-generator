import type { FiberId, WeightId } from './yarnData'

export type ShapeType = 'sphere' | 'oval' | 'halfSphere' | 'cylinder' | 'cone' | 'circle' | 'rectangle'

export interface BuilderPart {
  id: number
  name: string
  type: ShapeType
  kind: string     // what the part is, from the library ('snout', 'safetyEye'...); basic shapes use their type
  x: number        // center, in inches
  y: number        // center, in inches
  width: number    // inches
  height: number   // inches
  rotation: number // degrees, clockwise
  depth: number    // inches toward the viewer (negative = behind); only used by the 3D preview
  tiltX?: number   // degrees, tipped forward (+) or back (−); 3D only, doesn't change the pattern
  tiltY?: number   // degrees, turned to the side; 3D only
  color: string
  profile?: CustomProfile // only for drawn custom shapes (kind 'custom')
  yarn?: PartYarn  // made in a different yarn from the rest (e.g. a thinner one for a tiny nose)
}

// A part's own yarn and hook, when it isn't made in the project's yarn
export interface PartYarn {
  weight: WeightId
  fiber: FiberId
  hookMm: number
}

export interface ProfilePoint {
  x: number // distance from the center line, as a fraction of half the width (0..1)
  y: number // distance down from the top, as a fraction of the height (0..1)
}

// The right half of a custom shape's side outline, top to bottom
export interface CustomProfile {
  points: ProfilePoint[]
  openTop: boolean    // false: the top closes on the center line (magic ring)
  openBottom: boolean // false: the bottom closes; true: it's left open for sewing
}

// Designs saved before a field existed are missing it; fill in the defaults
export function withDefaults(parts: BuilderPart[]): BuilderPart[] {
  return parts.map((p) => ({
    ...p,
    kind: typeof p.kind === 'string' && p.kind ? p.kind : p.type,
    depth: typeof p.depth === 'number' ? p.depth : 0,
  }))
}

export interface PartPattern {
  name: string
  type: string
  totalRounds: number
  rounds: string[]
  warnings?: string[] // e.g. rounds of a drawn shape that had to be smoothed
}

// Height ÷ width for shapes with fixed proportions (null = you can set both)
export function aspectLock(type: ShapeType): number | null {
  if (type === 'sphere' || type === 'circle') return 1
  if (type === 'halfSphere') return 0.5
  return null
}

export const needsHeight = (type: ShapeType) => aspectLock(type) === null