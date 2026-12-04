import type { BuilderPart } from './types'

// "Left ear" -> "Right ear" (and back); names without a side get "(mirrored)"
export function mirroredName(name: string) {
  const swaps: Record<string, string> = { Left: 'Right', Right: 'Left', left: 'right', right: 'left', LEFT: 'RIGHT', RIGHT: 'LEFT' }
  return /\b(left|right)\b/i.test(name)
    ? name.replace(/\b(left|right)\b/gi, (side) => swaps[side] ?? side)
    : `${name} (mirrored)`
}

// The same part on the other side of a canvas `size` inches wide: flipped across the
// vertical center line, turned the other way, and tilted the other way in 3D
export function mirrorPart<T extends BuilderPart>(part: T, size: number): T {
  return {
    ...part,
    name: mirroredName(part.name),
    x: Math.round((size - part.x) * 100) / 100,
    rotation: part.rotation === 0 ? 0 : -part.rotation,
    ...(part.tiltY ? { tiltY: -part.tiltY } : {}),
  }
}
