import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import type { ThreeElements, ThreeEvent } from '@react-three/fiber'
import { ContactShadows, OrbitControls, Outlines, TransformControls } from '@react-three/drei'
import * as THREE from 'three'
import { profileOf, sampleProfile } from './customShape'
import { kindInfo, profile, shade } from './library'
import { FLAT, outDepth, placeParts } from './surface'
import type { Placement } from './surface'
import { partQuaternion, poseFromMove, poseFromRotate, snapPose } from './pose3d'
import type { BuilderPart, ShapeType } from './types'
import { FIBER_LOOKS, HALO_SHELLS, useYarnTextures, whiteTexture } from './yarnTexture'
import type { TextureQuality } from './yarnTexture'
import type { FiberId } from './yarnData'
import { estimateGauge } from './yarn'

export type GizmoMode = 'translate' | 'rotate'
export type { TextureQuality }

interface Props {
  parts: BuilderPart[]
  selectedId: number | null
  onSelect: (id: number | null) => void
  size: number            // canvas size in inches (same as the 2D builder)
  stitchesPerInch: number // only used to size the yarn texture
  rowsPerInch: number
  mode: GizmoMode         // what the gizmo on the selected part does
  snap: boolean           // while moving, stick the part onto the surface under the mouse
  onEdit: (id: number, changes: Partial<BuilderPart>) => void
  onGesture: (phase: 'start' | 'end') => void // a gizmo drag began or ended (one undo step)
  fiber: FiberId          // the yarn chosen in the yarn helper: how the surface looks
  quality: TextureQuality // low: smaller textures and fewer halo shells, for phones
  zoom?: number           // the canvas zoom buttons: 1 = the starting distance, 2 = twice as close
}

const HIGHLIGHT = '#d06a84' // theme.css --primary-strong (WebGL can't read CSS variables)

// ---------- One part ----------

function PartMesh({ part, placement, selected, onSelect, spi, rpi, register, fiber, quality }: {
  part: BuilderPart
  placement: Placement
  register: (id: number, group: THREE.Group | null) => void
  selected: boolean
  onSelect: (id: number) => void
  spi: number
  rpi: number
  fiber: FiberId
  quality: TextureQuality
}) {
  const { type, width: w, height: h, color } = part
  const look = kindInfo(part).look
  const flat = type === 'circle' || type === 'rectangle'

  // How many stitches/rows one stretch of the texture covers
  const around = flat ? w * spi : Math.PI * w * spi
  const along = type === 'sphere' || type === 'oval' ? (Math.PI / 2) * h * rpi
    : type === 'halfSphere' ? (Math.PI / 4) * w * rpi
    : h * rpi
  const feel = FIBER_LOOKS[fiber] // how the yarn looks (look is the part's shape)
  const textures = useYarnTextures(fiber, quality, around, along)
  const drawn = part.kind === 'custom' ? profileOf(part) : null
  const lathe = useMemo(() => drawn
    // the drawn outline, top to bottom; LatheGeometry wants (radius, height) with y up
    ? [...sampleProfile(drawn).points].reverse().map((p) => new THREE.Vector2(p.x * 0.5, 0.5 - p.y))
    : profile(look).map(([r, y]) => new THREE.Vector2(r, y)), [look, drawn])

  function click(e: ThreeEvent<MouseEvent>) {
    if (e.delta > 4) return // that was an orbit drag, not a click
    e.stopPropagation()
    onSelect(part.id)
  }

  const glow = { emissive: selected ? HIGHLIGHT : '#000000', emissiveIntensity: selected ? 0.12 : 0 }
  // The yarn: matte with "V" stitches (acrylic, wool), crisper with a little gloss (cotton), or
  // plush with a velvety sheen and hardly any stitches showing (chenille, velvet). The key makes
  // a new material when the maps change, so three.js rebuilds its shader.
  const yarn = (tint = color, side: THREE.Side = THREE.FrontSide) => (
    <meshPhysicalMaterial key={`${fiber}-${quality}`} color={tint} roughness={feel.roughness}
      sheen={feel.sheen} sheenRoughness={feel.sheenRoughness} sheenColor={shade(tint, feel.sheenLift)}
      clearcoat={feel.clearcoat} clearcoatRoughness={0.55}
      bumpMap={textures.bump} bumpScale={feel.relief}
      normalMap={textures.normal} normalScale={new THREE.Vector2(feel.relief, feel.relief)}
      side={side} {...glow} />
  )
  const outline = selected && <Outlines screenspace thickness={3} color={HIGHLIGHT} />

  // One clickable mesh: geometry + material (+ the selection outline)
  type MeshProps = Omit<ThreeElements['mesh'], 'children'>
  // Plain yarn pieces get the mohair halo: see-through shells pushed out along the surface,
  // each showing fewer of the loose fibers, so they thin out like real fuzz
  const solid = (geometry: ReactNode, props: MeshProps = {}, material?: ReactNode) => (
    <>
      <mesh {...props} onClick={click}>{geometry}{material ?? yarn()}{outline}</mesh>
      {!material && textures.fuzz && halo(geometry, props)}
    </>
  )
  function halo(geometry: ReactNode, props: MeshProps) {
    const shells = HALO_SHELLS[quality]
    // displacement is measured before the mesh is scaled, so undo the scale
    const s = props.scale
    const unit = Array.isArray(s) ? (Number(s[0]) + Number(s[1]) + Number(s[2])) / 3 : typeof s === 'number' ? s : 1
    return Array.from({ length: shells }, (_, i) => {
      const t = (i + 1) / shells
      return (
        <mesh key={i} {...props} raycast={() => null}>
          {geometry}
          <meshStandardMaterial color={shade(color, 0.04 + 0.08 * t)} roughness={1} alphaMap={textures.fuzz}
            alphaTest={0.25 + 0.6 * t} displacementMap={whiteTexture()} displacementScale={(feel.halo * t) / unit} />
        </mesh>
      )
    })
  }
  // A detail that isn't selectable on its own (highlights, paw pads)
  const detail = (geometry: ReactNode, props: MeshProps, material: ReactNode) => (
    <mesh {...props} onClick={click}>{geometry}{material}</mesh>
  )
  const shine = <meshBasicMaterial color="white" />
  const halfBall = <sphereGeometry args={[1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
  const out = outDepth(part)

  let mesh: ReactNode
  switch (look) {
    case 'custom':
      // open ends show their inside, so draw both faces
      mesh = solid(<latheGeometry args={[lathe, 64]} />, { scale: [w, h, w] }, yarn(color, THREE.DoubleSide))
      break
    case 'egg':
    case 'pear':
    case 'tail':
      mesh = solid(<latheGeometry args={[lathe, 48]} />, { scale: [w, h, w] })
      break
    case 'wing':
      mesh = solid(<latheGeometry args={[lathe, 48]} />, { scale: [w, h, w * 0.3] })
      break

    // Face parts are built facing you, standing on z = 0 (the surface they're sewn to)
    case 'snout':
    case 'muzzle':
    case 'nose':
      mesh = solid(halfBall, { rotation: [Math.PI / 2, 0, 0], scale: [w / 2, out, h / 2] })
      break
    case 'beak':
      // a cone pointing out of the face, tipped down a little
      mesh = (
        <group rotation={[0.3, 0, 0]}>
          {solid(<coneGeometry args={[0.5, 1, 32]} />,
            { rotation: [Math.PI / 2, 0, 0], position: [0, 0, out / 2], scale: [w, out, h] })}
        </group>
      )
      break
    case 'safetyEye':
      mesh = (
        <group>
          {solid(halfBall, { rotation: [Math.PI / 2, 0, 0], scale: [w / 2, out, h / 2] },
            <meshPhysicalMaterial color={color} roughness={0.12} clearcoat={1} clearcoatRoughness={0.05} {...glow} />)}
          {detail(<sphereGeometry args={[1, 16, 12]} />,
            { position: [-w * 0.15, h * 0.15, out * 0.8], scale: Math.min(w, h) * 0.1 }, shine)}
        </group>
      )
      break
    case 'roundEye':
    case 'ovalEye':
      mesh = (
        <group>
          {solid(<cylinderGeometry args={[0.5, 0.5, 1, 32]} />,
            { rotation: [Math.PI / 2, 0, 0], position: [0, 0, out / 2], scale: [w, out, h] })}
          {detail(<sphereGeometry args={[1, 16, 12]} />,
            { position: [-w * 0.15, h * 0.18, out], scale: [Math.min(w, h) * 0.11, Math.min(w, h) * 0.11, 0.02] }, shine)}
        </group>
      )
      break
    case 'sleepyEye':
      mesh = <SleepyEye w={w} h={h} color={color} glow={glow} outline={outline} onClick={click} />
      break

    case 'roundEar':
      // a shallow cup, open toward the front
      mesh = solid(halfBall, { rotation: [-Math.PI / 2, 0, 0], scale: [w / 2, w * 0.3, h / 2] },
        yarn(color, THREE.DoubleSide))
      break
    case 'flatEar':
      // a circle folded in half: a thick half disc with the fold along the bottom
      mesh = solid(<cylinderGeometry args={[0.5, 0.5, 1, 32, 1, false, Math.PI / 2, Math.PI]} />,
        { rotation: [Math.PI / 2, 0, 0], position: [0, -h / 2, 0], scale: [w, Math.min(0.2, w * 0.15), 2 * h] })
      break
    case 'pointyEar':
      mesh = solid(<coneGeometry args={[0.5, 1, 32]} />, { scale: [w, h, w * 0.35] })
      break
    case 'floppyEar':
      mesh = solid(<sphereGeometry args={[0.5, 32, 24]} />, { scale: [w, h, w * 0.4] })
      break
    case 'limb':
      mesh = solid(<capsuleGeometry args={[w / 2, Math.max(0.01, h - w), 8, 24]} />)
      break
    case 'paw': {
      // a squashed ball with darker pads on the front
      const depth = w * 0.35
      const onFront = (x: number, y: number) =>
        depth * Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2 - (y / (h / 2)) ** 2))
      const pad = yarn(shade(color, -0.3))
      const pads: [number, number, number][] = [[0, -h * 0.12, 0.2], [-w * 0.24, h * 0.17, 0.09],
        [0, h * 0.24, 0.09], [w * 0.24, h * 0.17, 0.09]]
      mesh = (
        <group>
          {solid(<sphereGeometry args={[0.5, 32, 24]} />, { scale: [w, h, depth * 2] })}
          {pads.map(([x, y, r]) =>
            <group key={`${x},${y}`}>
              {detail(<sphereGeometry args={[1, 16, 12]} />,
                { position: [x, y, onFront(x, y)], scale: [Math.min(w, h) * r, Math.min(w, h) * r * 0.8, 0.03] }, pad)}
            </group>)}
        </group>
      )
      break
    }

    default:
      mesh = basicMesh(type, w, h, placement, solid, yarn)
  }

  // 2D rotation is clockwise with y down; in 3D y points up, so it turns the other way.
  // Flat and face parts are also tilted to follow the surface they sit on.
  // Its 2D rotation, its 3D tilt, and (on a surface) turned to follow that surface
  const orientation = useMemo(() => partQuaternion(part, placement), [part, placement])
  const id = part.id
  const ref = useCallback((group: THREE.Group | null) => register(id, group), [register, id])

  return (
    <group ref={ref} position={placement.position} quaternion={orientation} userData={{ partId: id }}>
      {mesh}
    </group>
  )
}

// The seven basic shapes, each built at unit size and scaled to the part
function basicMesh(
  type: ShapeType, w: number, h: number, placement: Placement,
  solid: (geometry: ReactNode, props?: Omit<ThreeElements['mesh'], 'children'>, material?: ReactNode) => ReactNode,
  yarn: (tint?: string, side?: THREE.Side) => ReactNode,
) {
  switch (type) {
    case 'sphere':
    case 'oval':
      return solid(<sphereGeometry args={[0.5, 48, 32]} />, { scale: [w, h, w] })
    case 'halfSphere':
      // dome on a flat open edge, centered like the 2D shape
      return solid(<sphereGeometry args={[0.5, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />,
        { scale: [w, 2 * h, w], position: [0, placement.lie === 'dome' ? 0 : -h / 2, 0] },
        yarn(undefined, THREE.DoubleSide))
    case 'cylinder':
      return solid(<cylinderGeometry args={[0.5, 0.5, 1, 48]} />, { scale: [w, h, w] })
    case 'cone':
      return solid(<coneGeometry args={[0.5, 1, 48]} />, { scale: [w, h, w] })
    case 'circle':
      // a thin disc facing the front, like in the 2D view
      return solid(<cylinderGeometry args={[0.5, 0.5, 1, 48]} />, { rotation: [Math.PI / 2, 0, 0], scale: [w, FLAT, h] })
    default:
      return solid(<boxGeometry args={[1, 1, 1]} />, { scale: [w, h, FLAT] })
  }
}

// An embroidered closed eye: a curved strand with three short lashes below it
function SleepyEye({ w, h, color, glow, outline, onClick }: {
  w: number
  h: number
  color: string
  glow: { emissive: string; emissiveIntensity: number }
  outline: ReactNode
  onClick: (e: ThreeEvent<MouseEvent>) => void
}) {
  const radius = Math.max(0.02, h * 0.14)
  const { curve, lashes } = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-w / 2, h * 0.3, radius), new THREE.Vector3(0, -h * 0.7, radius), new THREE.Vector3(w / 2, h * 0.3, radius))
    const lashes = [0.3, 0.5, 0.7].map((t) => {
      const start = curve.getPoint(t)
      const end = start.clone().add(new THREE.Vector3((t - 0.5) * w * 0.4, -h * 0.5, 0))
      return new THREE.LineCurve3(start, end)
    })
    return { curve, lashes }
  }, [w, h, radius])
  const material = <meshStandardMaterial color={color} roughness={0.8} {...glow} />
  return (
    <group>
      <mesh onClick={onClick}><tubeGeometry args={[curve, 24, radius, 8, false]} />{material}{outline}</mesh>
      {lashes.map((lash, i) => (
        <mesh key={i} onClick={onClick}><tubeGeometry args={[lash, 2, radius * 0.6, 6, false]} />{material}</mesh>
      ))}
      {/* an invisible box so the thin line is easy to click */}
      <mesh onClick={onClick} position={[0, 0, radius]}>
        <boxGeometry args={[w, h * 1.4, radius * 2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}

// ---------- The scene ----------

export default function Preview3D(props: Props) {
  const { size, onSelect } = props
  const gizmoBusy = useRef(false) // a click on the gizmo shouldn't count as a click on empty space
  return (
    <Canvas
      className="preview3d"
      camera={{ position: [0, size * 0.15, size * 1.6], fov: 35, near: 0.1, far: size * 20 }}
      dpr={props.quality === 'high' ? [1, 2] : [1, 1.25]}
      onPointerMissed={(e) => { if (e.type === 'click' && !gizmoBusy.current) onSelect(null) }}
    >
      <Scene {...props} gizmoBusy={gizmoBusy} />
    </Canvas>
  )
}

// The zoom buttons move the camera along its current line of sight; scroll and pinch still work too
function ZoomTo({ zoom, size }: { zoom: number; size: number }) {
  const camera = useThree((state) => state.camera)
  const controls = useThree((state) => state.controls) as unknown as { target: THREE.Vector3; update: () => void } | null
  useEffect(() => {
    if (!controls) return
    const distance = Math.hypot(size * 0.15, size * 1.6) / zoom
    const offset = camera.position.clone().sub(controls.target)
    if (offset.lengthSq() === 0) return
    camera.position.copy(controls.target).add(offset.setLength(distance))
    controls.update()
  }, [zoom, size, camera, controls])
  return null
}

function Scene({ parts, selectedId, onSelect, size, stitchesPerInch, rowsPerInch, mode, snap, onEdit, onGesture,
  fiber, quality, zoom = 1, gizmoBusy }: Props & { gizmoBusy: { current: boolean } }) {
  const placements = useMemo(() => placeParts(parts, size), [parts, size])
  const get = useThree((state) => state.get)

  // Every part's group, so the gizmo can grab the selected one and snapping can raycast the rest
  const groups = useRef(new Map<number, THREE.Group>())
  const [target, setTarget] = useState<THREE.Group | null>(null)
  const register = useCallback((id: number, group: THREE.Group | null) => {
    if (group) groups.current.set(id, group)
    else groups.current.delete(id)
  }, [])
  useEffect(() => {
    setTarget(selectedId === null ? null : groups.current.get(selectedId) ?? null)
  }, [selectedId, parts])

  const selected = parts.find((p) => p.id === selectedId)

  // The gizmo moved or turned the selected part: write that back to the part
  function onObjectChange() {
    if (!target || !selected) return
    const placement = placements.get(selected.id)!
    if (mode === 'rotate') {
      onEdit(selected.id, poseFromRotate(placement, target.quaternion))
      return
    }
    if (snap) {
      const hit = surfaceUnderPointer()
      if (hit) {
        onEdit(selected.id, snapPose(selected, parts, size, hit.point, hit.normal))
        return
      }
    }
    onEdit(selected.id, poseFromMove(selected, parts, size, target.position))
  }

  // The first other part under the mouse, and which way its surface faces there
  function surfaceUnderPointer() {
    const { raycaster, pointer, camera } = get()
    raycaster.setFromCamera(pointer, camera)
    const others = [...groups.current].filter(([id]) => id !== selectedId).map(([, group]) => group)
    for (const hit of raycaster.intersectObjects(others, true)) {
      const material = (hit.object as THREE.Mesh).material as THREE.Material | undefined
      if (!hit.face || (material && material.transparent && material.opacity === 0)) continue // click helpers
      const normal = hit.face.normal.clone()
        .applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize()
      if (normal.dot(raycaster.ray.direction) > 0) normal.negate() // the inside of an open shape
      return { point: hit.point, normal }
    }
    return null
  }

  return (
    <>
      {/* soft light: warm sky, light from the front-top, a faint fill from behind */}
      <hemisphereLight args={['#fff6ee', '#cdb8aa', 1.4]} />
      <directionalLight position={[size * 0.4, size * 0.8, size]} intensity={1.6} />
      <directionalLight position={[-size * 0.6, size * 0.2, -size * 0.5]} intensity={0.45} />

      {parts.map((p) => (
        <PartMesh key={p.id} part={p} placement={placements.get(p.id)!} selected={p.id === selectedId}
          onSelect={onSelect} register={register} quality={quality}
          fiber={p.yarn?.fiber ?? fiber}
          spi={p.yarn ? estimateGauge({ ...p.yarn, wpi: null }).stitchesPerInch : stitchesPerInch}
          rpi={p.yarn ? estimateGauge({ ...p.yarn, wpi: null }).rowsPerInch : rowsPerInch} />
      ))}

      {/* drei turns the orbit controls (makeDefault) off while this gizmo is being dragged */}
      {target && (
        <TransformControls object={target} mode={mode} size={0.8}
          onObjectChange={onObjectChange}
          onMouseDown={() => { gizmoBusy.current = true; onGesture('start') }}
          onMouseUp={() => { onGesture('end'); setTimeout(() => { gizmoBusy.current = false }, 0) }} />
      )}

      <ContactShadows position={[0, -size / 2 - 0.02, 0]} scale={size * 1.6}
        far={size} blur={2.5} opacity={0.35} />
      {/* touch: one finger is for the gizmo while a part is selected, two fingers orbit and zoom */}
      <ZoomTo zoom={zoom} size={size} />
      <OrbitControls makeDefault enableDamping minDistance={size * 0.4} maxDistance={size * 4}
        touches={{ ONE: selectedId === null ? THREE.TOUCH.ROTATE : (-1 as unknown as THREE.TOUCH), TWO: THREE.TOUCH.DOLLY_ROTATE }} />
    </>
  )
}
