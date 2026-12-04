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
  color: string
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
}

// Height ÷ width for shapes with fixed proportions (null = you can set both)
export function aspectLock(type: ShapeType): number | null {
  if (type === 'sphere' || type === 'circle') return 1
  if (type === 'halfSphere') return 0.5
  return null
}

export const needsHeight = (type: ShapeType) => aspectLock(type) === null