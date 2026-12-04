import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { sampleProfile } from './customShape'
import type { CustomProfile } from './types'

// The drawn outline spun around its center line (three.js LatheGeometry), for the profile editor
export default function ProfilePreview3D({ profile, width, height, color }: {
  profile: CustomProfile
  width: number
  height: number
  color: string
}) {
  const points = useMemo(
    // bottom to top, as (radius, height) with y up, in inches
    () => [...sampleProfile(profile).points].reverse()
      .map((p) => new THREE.Vector2((p.x * width) / 2, (0.5 - p.y) * height)),
    [profile, width, height])
  const size = Math.max(width, height)

  return (
    <Canvas className="profile-preview3d" camera={{ position: [0, size * 0.5, size * 2.2], fov: 35 }} dpr={[1, 2]}>
      <hemisphereLight args={['#fff6ee', '#cdb8aa', 1.4]} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} />
      <directionalLight position={[-3, 1, -2]} intensity={0.45} />
      <mesh>
        <latheGeometry args={[points, 64]} />
        <meshPhysicalMaterial color={color} roughness={0.95} sheen={1} sheenRoughness={0.5} sheenColor={color}
          side={THREE.DoubleSide} />
      </mesh>
      <OrbitControls enableDamping minDistance={size * 0.6} maxDistance={size * 6} />
    </Canvas>
  )
}
