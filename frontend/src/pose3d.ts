import * as THREE from 'three'
import { kindInfo } from './library'
import { FLAT, placeParts } from './surface'
import type { Placement } from './surface'
import type { BuilderPart } from './types'

// Turning parts into 3D poses and back. A part's 3D orientation is built in three steps:
//   spin  - its 2D rotation, around the axis pointing at you
//   tilt  - tiltX (forward/back) then tiltY (sideways), 3D only
//   auto  - for parts sitting on a surface (eyes, patches...), turned to follow that surface
// so: orientation = auto × tilt × spin

const RAD = Math.PI / 180
const Z = new THREE.Vector3(0, 0, 1)
const Y = new THREE.Vector3(0, 1, 0)
const round = (v: number, step: number) => Math.round(v / step) * step

function spinOf(part: BuilderPart) {
  return new THREE.Quaternion().setFromAxisAngle(Z, -part.rotation * RAD) // 2D is clockwise with y down
}

function tiltOf(part: BuilderPart) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler((part.tiltX ?? 0) * RAD, (part.tiltY ?? 0) * RAD, 0, 'YXZ'))
}

function autoOf(placement: Placement) {
  if (!placement.lie) return new THREE.Quaternion()
  // a dome's axis is its local y; everything else faces along its local z
  const facing = placement.lie === 'dome' ? Y : Z
  return new THREE.Quaternion().setFromUnitVectors(facing, new THREE.Vector3(...placement.normal))
}

export function partQuaternion(part: BuilderPart, placement: Placement) {
  const q = autoOf(placement).multiply(tiltOf(part))
  return placement.lie === 'dome' ? q : q.multiply(spinOf(part))
}

// Where the part would sit at (x, y) with no depth offset, so a 3D position can be turned
// back into the depth setting (which is measured from there)
function baseAt(part: BuilderPart, parts: BuilderPart[], size: number, x: number, y: number) {
  const moved = { ...part, x, y, depth: 0 }
  return placeParts(parts.map((p) => (p.id === part.id ? moved : p)), size).get(part.id)!
}

const toCanvas = (size: number, v: THREE.Vector3) => ({
  x: round(v.x + size / 2, 0.01),
  y: round(size / 2 - v.y, 0.01), // 3D y points up, the canvas's points down
})

// The move gizmo left the part at `position`
export function poseFromMove(part: BuilderPart, parts: BuilderPart[], size: number, position: THREE.Vector3) {
  const guess = toCanvas(size, position)
  // Parts on a surface sit a hair along its normal; take that back out so a part doesn't creep
  const base = baseAt(part, parts, size, guess.x, guess.y)
  const nudge = { x: base.position[0] - (guess.x - size / 2), y: base.position[1] - (size / 2 - guess.y) }
  const x = round(guess.x - nudge.x, 0.01)
  const y = round(guess.y + nudge.y, 0.01)
  return { x, y, depth: round(position.z - base.position[2], 0.01) }
}

// The rotate gizmo left the part at `quaternion`: split it back into tilt and spin
export function poseFromRotate(placement: Placement, quaternion: THREE.Quaternion) {
  const rest = autoOf(placement).invert().multiply(quaternion)
  const e = new THREE.Euler().setFromQuaternion(rest, 'YXZ')
  const deg = (r: number) => Math.round(r / RAD)
  const spin = placement.lie === 'dome' ? {} : { rotation: ((deg(-e.z) + 540) % 360) - 180 }
  return { tiltX: deg(e.x), tiltY: deg(e.y), ...spin }
}

// How a part meets a surface it's snapped onto: which of its axes points away from the surface,
// and how far its center (or base) sits out from it
function snapFit(part: BuilderPart) {
  switch (kindInfo(part).mount) {
    case 'out': return { axis: Z, out: 0 }                                    // eyes, snouts: base on the surface
    case 'flat': return { axis: Z, out: FLAT / 2 }                            // patches lie on it
    case 'dome': return { axis: Y, out: 0 }                                   // open edge on it
    case 'none': return { axis: Y, out: part.height * 0.4 }                   // ears, limbs stand up off it
    default: return { axis: Z, out: Math.min(part.width, part.height) * 0.25 } // a little sunk in
  }
}

// Put the part on a surface at `point`, facing along `normal` (both in 3D)
export function snapPose(part: BuilderPart, parts: BuilderPart[], size: number,
  point: THREE.Vector3, normal: THREE.Vector3) {
  const { axis, out } = snapFit(part)
  const center = point.clone().addScaledVector(normal, out)
  const { x, y } = toCanvas(size, center)
  const base = baseAt({ ...part, tiltX: 0, tiltY: 0 }, parts, size, x, y)
  const depth = round(center.z - base.position[2], 0.01)

  // Find tiltX, tiltY so that auto × tilt turns the part's axis to the normal:
  // the axis after the spin is f; it has to end up at d = auto⁻¹ × normal
  const d = normal.clone().applyQuaternion(autoOf(base).invert())
  let spun = base.lie === 'dome' ? axis.clone() : axis.clone().applyQuaternion(spinOf(part))
  // Tilting can't undo a 2D rotation that leans the axis sideways too far (an ear rotated
  // 30° can't be stood straight up on top of a head), so then the rotation is reset too
  let spin = {}
  if (Math.abs(d.y) > Math.hypot(spun.y, spun.z) + 1e-6 && base.lie !== 'dome') {
    spun = axis.clone()
    spin = { rotation: 0 }
  }
  // Rx changes only y and z: pick tiltX so f's y matches d's y...
  const reach = Math.hypot(spun.y, spun.z)
  const phase = Math.atan2(spun.z, spun.y)
  const tiltX = Math.acos(Math.max(-1, Math.min(1, reach > 1e-6 ? d.y / reach : 0))) - phase
  // ...then Ry turns it around the vertical axis onto d
  const v = spun.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), tiltX)
  const tiltY = Math.atan2(d.x, d.z) - Math.atan2(v.x, v.z)
  const deg = (r: number) => ((Math.round(r / RAD) + 540) % 360) - 180

  return { x, y, depth, tiltX: deg(tiltX), tiltY: deg(tiltY), ...spin }
}
