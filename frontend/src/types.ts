export type ShapeType = 'sphere' | 'oval' | 'halfSphere' | 'cylinder' | 'cone' | 'circle' | 'rectangle'

export interface BuilderPart {
  id: number
  name: string
  type: ShapeType
  x: number        // center, in inches
  y: number        // center, in inches
  width: number    // inches
  height: number   // inches
  rotation: number // degrees, clockwise
  color: string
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