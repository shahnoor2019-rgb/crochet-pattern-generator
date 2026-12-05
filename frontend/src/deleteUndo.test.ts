import { describe, expect, it } from 'vitest'
import { restored } from './useProject'
import type { BuilderPart } from './types'

const part = (id: number, name: string): BuilderPart =>
  ({ id, name, type: 'sphere', kind: 'sphere', x: 4, y: 4, width: 1, height: 1, rotation: 0, depth: 0, color: '#f4a6b8' })

// "Head deleted. Undo" puts the part back where it was in the drawing order
describe('undoing a delete', () => {
  const body = part(1, 'Body')
  const head = part(2, 'Head')
  const ear = part(3, 'Ear')

  it('puts the part back in its old place', () => {
    expect(restored([body, ear], head, 1).map((p) => p.name)).toEqual(['Body', 'Head', 'Ear'])
    expect(restored([head, ear], body, 0).map((p) => p.name)).toEqual(['Body', 'Head', 'Ear'])
  })

  it('goes on top if parts were removed since', () => {
    expect(restored([body], ear, 2).map((p) => p.name)).toEqual(['Body', 'Ear'])
  })

  it('keeps edits made to other parts in the meantime', () => {
    const moved = { ...body, x: 6 }
    expect(restored([moved, ear], head, 1)[0].x).toBe(6)
  })
})
