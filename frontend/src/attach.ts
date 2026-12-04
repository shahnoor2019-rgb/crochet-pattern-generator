import { add, cross, dot, normalize, scale, surfaceAt } from './shape3d'
import type { Vec } from './shape3d'
import type { BuilderPart } from './types'

// Sewing a limb, ear, tail or wing onto a round parent part (usually the body or head).
// The limb's sewn end is put a little inside the parent's real 3D surface at the spot you name,
// and the limb points away from there. Everything is worked out from the parent's size and
// shape, so a bigger or smaller body still gets its limbs attached.

export interface Attachment {
  height: number // where on the parent: 0 = bottom, 1 = top
  around: number // degrees around the parent from its center front; negative is toward the canvas's left
  // Which way the limb points away from the parent, as a mix of: out of the parent's surface,
  // up (negative = down) and forward toward you (negative = back)
  lean: { out?: number; up?: number; forward?: number }
  // For flat pieces: which way their flat side faces. Round pieces leave it out.
  face?: 'front' | 'surface' | 'up'
  // The end that gets sewn on: 1 = its top in 2D (arms, legs, wings), -1 = its bottom (ears, tails)
  end?: 1 | -1
}

// How far the sewn end sits inside the parent, as a fraction of the limb's width
export const SEWN_IN = 0.2

type Pose = Pick<BuilderPart, 'x' | 'y' | 'depth' | 'rotation' | 'tiltX' | 'tiltY'>
type Sized = Pick<BuilderPart, 'width' | 'height'>
type Parent = Omit<BuilderPart, 'id'>

const RAD = Math.PI / 180
const round = (v: number, step: number) => Math.round(v / step) * step
const deg = (r: number) => ((Math.round(r / RAD) + 540) % 360) - 180

// Turn a vector by a 2D rotation (clockwise with y down, so the other way in 3D)
function spin(v: Vec, rotation: number): Vec {
  const a = -rotation * RAD
  return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]]
}

// Split an orientation (the part's own x, y and z axes in 3D) into the part's settings:
// 3D = tilt (Euler YXZ from tiltX, tiltY) × spin (−rotation about z), as the preview builds it
function settingsOf(X: Vec, Y: Vec, Z: Vec) {
  const tiltX = Math.asin(Math.max(-1, Math.min(1, -Z[1])))
  const tiltY = Math.atan2(Z[0], Z[2])
  const z = Math.atan2(X[1], Y[1])
  return { tiltX: deg(tiltX), tiltY: deg(tiltY), rotation: deg(-z) }
}

export function attach(limb: Sized & { kind: string }, parent: Parent, size: number, at: Attachment): Pose {
  if (parent.tiltX || parent.tiltY) throw new Error('Limbs can only be attached to a part that is not tilted in 3D')
  const end = at.end ?? 1

  // The spot on the parent's surface, in 3D (origin at the canvas center, y up)
  const center: Vec = [parent.x - size / 2, size / 2 - parent.y, parent.depth]
  const local = surfaceAt(parent as BuilderPart, at.height, at.around)
  const surface = add(center, spin(local.point, parent.rotation))
  const normal = spin(local.normal, parent.rotation)

  // The sewn end goes in a little; the limb points away along `away`
  const sewn = add(surface, scale(normal, -SEWN_IN * limb.width))
  const { out = 0, up = 0, forward = 0 } = at.lean
  const away = normalize(add(add(scale(normal, out), [0, up, 0]), [0, 0, forward]))
  const mid = add(sewn, scale(away, limb.height / 2))

  // The limb's own y axis points to its top; its sewn end points back at the parent
  const Y = scale(away, -end)
  const side = (v: Vec) => normalize(add(v, scale(Y, -dot(v, Y)))) // v made square to Y
  const frame = (Z: Vec) => settingsOf(cross(Y, Z), Y, Z)

  let settings
  if (at.face) {
    const facing: Vec = at.face === 'front' ? [0, 0, 1] : at.face === 'up' ? [0, 1, 0] : normal
    settings = frame(side(facing))
  } else {
    // Round pieces look the same however they're turned about their length: pick the turn whose
    // 2D rotation matches the direction you see the limb going on the front view
    const seen = Math.atan2(Y[0], Y[1]) / RAD
    const a = side(Math.abs(Y[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0])
    const b = cross(Y, a)
    let best = frame(a)
    for (let turn = 0; turn < 360; turn += 2) {
      const t = turn * RAD
      const candidate = frame(add(scale(a, Math.cos(t)), scale(b, Math.sin(t))))
      const off = (r: number) => Math.abs(((r - seen + 540) % 360) - 180)
      if (off(candidate.rotation) < off(best.rotation)) best = candidate
    }
    settings = best
  }

  return {
    x: round(mid[0] + size / 2, 0.01),
    y: round(size / 2 - mid[1], 0.01),
    depth: round(mid[2], 0.01),
    ...settings,
  }
}
