import { useEffect, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'
import { ContactShadows, OrbitControls, Outlines } from '@react-three/drei'
import * as THREE from 'three'
import { FLAT, placeParts } from './surface'
import type { Placement } from './surface'
import type { BuilderPart } from './types'

interface Props {
  parts: BuilderPart[]
  selectedId: number | null
  onSelect: (id: number | null) => void
  size: number            // canvas size in inches (same as the 2D builder)
  stitchesPerInch: number // only used to size the yarn texture
  rowsPerInch: number
}

const HIGHLIGHT = '#c0675b'

// ---------- A tiny procedural "stitch" texture, used as a bump map ----------

let stitchCanvas: HTMLCanvasElement | null = null

// One tile = one single crochet stitch: a "V" of two yarn legs, with fuzzy noise on top
function stitchImage() {
  if (stitchCanvas) return stitchCanvas
  const s = 64
  const canvas = document.createElement('canvas')
  canvas.width = s
  canvas.height = s
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#404040' // the gaps between stitches sit low
  ctx.fillRect(0, 0, s, s)

  // the two legs of the V, lighter = raised
  for (const side of [-1, 1]) {
    const leg = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.3)
    leg.addColorStop(0, '#f0f0f0')
    leg.addColorStop(1, '#505050')
    ctx.save()
    ctx.translate(s / 2 + (side * s) / 5, s / 2)
    ctx.rotate((side * -28 * Math.PI) / 180)
    ctx.scale(0.55, 1.25)
    ctx.fillStyle = leg
    ctx.beginPath()
    ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // fuzz
  const img = ctx.getImageData(0, 0, s, s)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 40
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
  stitchCanvas = canvas
  return canvas
}

// A copy of the stitch texture, repeated to roughly match the real number of stitches and rows
function useStitchTexture(stitchesAround: number, rows: number) {
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(stitchImage())
    t.wrapS = THREE.RepeatWrapping
    t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 4
    t.repeat.set(Math.max(1, Math.round(stitchesAround)), Math.max(1, Math.round(rows)))
    return t
  }, [stitchesAround, rows])
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

// ---------- One part ----------

function PartMesh({ part, placement, selected, onSelect, spi, rpi }: {
  part: BuilderPart
  placement: Placement
  selected: boolean
  onSelect: (id: number) => void
  spi: number
  rpi: number
}) {
  const { type, width: w, height: h } = part
  const flat = type === 'circle' || type === 'rectangle'

  // How many stitches/rows one stretch of the texture covers
  const around = flat ? w * spi : Math.PI * w * spi
  const along = type === 'sphere' || type === 'oval' ? (Math.PI / 2) * h * rpi
    : type === 'halfSphere' ? (Math.PI / 4) * w * rpi
    : h * rpi
  const bump = useStitchTexture(around, along)

  function click(e: ThreeEvent<MouseEvent>) {
    if (e.delta > 4) return // that was an orbit drag, not a click
    e.stopPropagation()
    onSelect(part.id)
  }

  const material = (
    <meshPhysicalMaterial
      color={part.color}
      roughness={0.95}
      sheen={1}
      sheenRoughness={0.5}
      sheenColor={part.color}
      bumpMap={bump}
      bumpScale={1}
      emissive={selected ? HIGHLIGHT : '#000000'}
      emissiveIntensity={selected ? 0.12 : 0}
      side={type === 'halfSphere' ? THREE.DoubleSide : THREE.FrontSide}
    />
  )
  const outline = selected && <Outlines screenspace thickness={3} color={HIGHLIGHT} />

  // Every mesh is built at unit size and scaled to the part's width and height
  let mesh
  switch (type) {
    case 'sphere':
    case 'oval':
      mesh = (
        <mesh scale={[w, h, w]} onClick={click} castShadow>
          <sphereGeometry args={[0.5, 48, 32]} />{material}{outline}
        </mesh>
      )
      break
    case 'halfSphere':
      // dome on a flat open edge, centered like the 2D shape
      mesh = (
        <mesh scale={[w, 2 * h, w]} position={[0, placement.lie === 'dome' ? 0 : -h / 2, 0]} onClick={click}>
          <sphereGeometry args={[0.5, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />{material}{outline}
        </mesh>
      )
      break
    case 'cylinder':
      mesh = (
        <mesh scale={[w, h, w]} onClick={click}>
          <cylinderGeometry args={[0.5, 0.5, 1, 48]} />{material}{outline}
        </mesh>
      )
      break
    case 'cone':
      mesh = (
        <mesh scale={[w, h, w]} onClick={click}>
          <coneGeometry args={[0.5, 1, 48]} />{material}{outline}
        </mesh>
      )
      break
    case 'circle':
      // a thin disc facing the front, like in the 2D view
      mesh = (
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={[w, FLAT, h]} onClick={click}>
          <cylinderGeometry args={[0.5, 0.5, 1, 48]} />{material}{outline}
        </mesh>
      )
      break
    default:
      mesh = (
        <mesh scale={[w, h, FLAT]} onClick={click}>
          <boxGeometry args={[1, 1, 1]} />{material}{outline}
        </mesh>
      )
  }

  // 2D rotation is clockwise with y down; in 3D y points up, so it turns the other way.
  // Flat parts are also tilted to lie along the surface they sit on.
  const orientation = useMemo(() => {
    const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (-part.rotation * Math.PI) / 180)
    if (!placement.lie) return spin
    // flat pieces face along the surface normal; a dome's axis (its local y) points along it
    const facing = placement.lie === 'dome' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
    const tilt = new THREE.Quaternion().setFromUnitVectors(facing, new THREE.Vector3(...placement.normal))
    return placement.lie === 'dome' ? tilt : tilt.multiply(spin)
  }, [part.rotation, placement.lie, placement.normal])

  return (
    <group position={placement.position} quaternion={orientation}>
      {mesh}
    </group>
  )
}

// ---------- The scene ----------

export default function Preview3D({ parts, selectedId, onSelect, size, stitchesPerInch, rowsPerInch }: Props) {
  const placements = useMemo(() => placeParts(parts, size), [parts, size])
  return (
    <Canvas
      className="preview3d"
      camera={{ position: [0, size * 0.15, size * 1.6], fov: 35, near: 0.1, far: size * 20 }}
      dpr={[1, 2]}
      onPointerMissed={(e) => { if (e.type === 'click') onSelect(null) }}
    >
      {/* soft light: warm sky, light from the front-top, a faint fill from behind */}
      <hemisphereLight args={['#fff6ee', '#cdb8aa', 1.4]} />
      <directionalLight position={[size * 0.4, size * 0.8, size]} intensity={1.6} />
      <directionalLight position={[-size * 0.6, size * 0.2, -size * 0.5]} intensity={0.45} />

      {parts.map((p) => (
        <PartMesh key={p.id} part={p} placement={placements.get(p.id)!} selected={p.id === selectedId}
          onSelect={onSelect} spi={stitchesPerInch} rpi={rowsPerInch} />
      ))}

      <ContactShadows position={[0, -size / 2 - 0.02, 0]} scale={size * 1.6}
        far={size} blur={2.5} opacity={0.35} />
      <OrbitControls makeDefault enableDamping minDistance={size * 0.4} maxDistance={size * 4} />
    </Canvas>
  )
}
