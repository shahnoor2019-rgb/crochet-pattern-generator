import type { BuilderPart } from './types'

const TOLERANCE = 0.1 // inches: parts this close count as touching

// Half the width/height of the box around a part, taking rotation into account
export function boundingHalfSize(p: BuilderPart) {
  const t = (p.rotation * Math.PI) / 180
  const cos = Math.abs(Math.cos(t))
  const sin = Math.abs(Math.sin(t))
  return {
    hw: (p.width / 2) * cos + (p.height / 2) * sin,
    hh: (p.width / 2) * sin + (p.height / 2) * cos,
  }
}

function touches(a: BuilderPart, b: BuilderPart) {
  const A = boundingHalfSize(a)
  const B = boundingHalfSize(b)
  return (
    Math.abs(a.x - b.x) <= A.hw + B.hw + TOLERANCE &&
    Math.abs(a.y - b.y) <= A.hh + B.hh + TOLERANCE
  )
}

function sideOf(small: BuilderPart, big: BuilderPart) {
  const B = boundingHalfSize(big)
  const nx = (small.x - big.x) / B.hw
  const ny = (small.y - big.y) / B.hh
  if (Math.abs(nx) < 0.3 && Math.abs(ny) < 0.3) return 'front'
  if (Math.abs(ny) >= Math.abs(nx)) return ny < 0 ? 'top' : 'bottom'
  return nx < 0 ? 'left side' : 'right side'
}

export function assemblyNotes(parts: BuilderPart[]): string[] {
  const notes: string[] = []
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i]
      const b = parts[j]
      if (!touches(a, b)) continue
      const [small, big] = a.width * a.height <= b.width * b.height ? [a, b] : [b, a]
      const tilt = small.rotation ? `, tilted ${small.rotation}°` : ''
      notes.push(`Sew ${small.name} to the ${sideOf(small, big)} of ${big.name}${tilt}.`)
    }
  }
  return notes
}