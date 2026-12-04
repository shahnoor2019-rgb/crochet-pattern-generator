import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { FiberId } from './yarnData'

// How each fiber looks in the 3D preview. All textures are drawn on small canvases, so nothing is
// downloaded: one tile is one single crochet stitch, repeated to match the real stitch count.

export type TextureQuality = 'low' | 'high'

type Tile = 'v' | 'crisp' | 'plush' | 'velvet'

export interface FiberLook {
  tile: Tile
  relief: number         // how strongly the stitches show (bump/normal strength)
  roughness: number
  sheen: number          // MeshPhysicalMaterial sheen: the soft rim light of fabric and velvet
  sheenRoughness: number
  sheenLift: number      // sheen color: the yarn color lightened this much
  clearcoat: number      // a faint gloss (mercerised cotton)
  fuzz: number           // grain noise in the tile (wool and mohair are hairier)
  halo: number           // inches of fuzzy halo around the surface (0 = none)
}

export const FIBER_LOOKS: Record<FiberId, FiberLook> = {
  acrylic: { tile: 'v', relief: 1, roughness: 0.95, sheen: 0.25, sheenRoughness: 0.8, sheenLift: 0.1, clearcoat: 0, fuzz: 30, halo: 0 },
  wool: { tile: 'v', relief: 0.9, roughness: 1, sheen: 0.45, sheenRoughness: 0.75, sheenLift: 0.15, clearcoat: 0, fuzz: 55, halo: 0 },
  cotton: { tile: 'crisp', relief: 1.3, roughness: 0.6, sheen: 0.3, sheenRoughness: 0.45, sheenLift: 0.2, clearcoat: 0.18, fuzz: 10, halo: 0 },
  chenille: { tile: 'plush', relief: 0.35, roughness: 1, sheen: 1, sheenRoughness: 0.35, sheenLift: 0.35, clearcoat: 0, fuzz: 20, halo: 0 },
  velvet: { tile: 'velvet', relief: 0.2, roughness: 0.9, sheen: 1, sheenRoughness: 0.22, sheenLift: 0.45, clearcoat: 0, fuzz: 12, halo: 0 },
  mohair: { tile: 'v', relief: 0.45, roughness: 1, sheen: 0.6, sheenRoughness: 0.8, sheenLift: 0.25, clearcoat: 0, fuzz: 60, halo: 0.11 },
}

// How many see-through shells make the mohair halo
export const HALO_SHELLS: Record<TextureQuality, number> = { low: 2, high: 7 }
const TILE_SIZE: Record<TextureQuality, number> = { low: 64, high: 128 }

// ---------- Height tiles: lighter = raised ----------

const cache = new Map<string, HTMLCanvasElement>()

function canvas(s: number) {
  const c = document.createElement('canvas')
  c.width = s
  c.height = s
  return [c, c.getContext('2d')!] as const
}

function addGrain(ctx: CanvasRenderingContext2D, s: number, amount: number) {
  const img = ctx.getImageData(0, 0, s, s)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * amount
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)
}

function heightTile(tile: Tile, s: number, fuzz: number) {
  const key = `${tile}-${s}-${fuzz}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, ctx] = canvas(s)
  ctx.fillStyle = tile === 'crisp' ? '#262626' : tile === 'v' ? '#404040' : '#707070'
  ctx.fillRect(0, 0, s, s)

  if (tile === 'v' || tile === 'crisp') {
    // the two legs of the "V"; cotton's are firmer, with the twist of the plies showing
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(s / 2 + (side * s) / 5, s / 2)
      ctx.rotate((side * -28 * Math.PI) / 180)
      ctx.scale(0.55, 1.25)
      const leg = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 0.3)
      leg.addColorStop(0, '#f2f2f2')
      if (tile === 'crisp') leg.addColorStop(0.7, '#d0d0d0')
      leg.addColorStop(1, tile === 'crisp' ? '#303030' : '#505050')
      ctx.fillStyle = leg
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2)
      ctx.fill()
      if (tile === 'crisp') {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'
        ctx.lineWidth = s / 64
        for (let k = -4; k <= 4; k++) {
          ctx.beginPath()
          ctx.moveTo(-s * 0.3, k * s * 0.07 - s * 0.05)
          ctx.lineTo(s * 0.3, k * s * 0.07 + s * 0.05)
          ctx.stroke()
        }
      }
      ctx.restore()
    }
  } else {
    // chenille: each stitch a soft puff; velvet: barely any shape at all
    const puffs = tile === 'plush' ? [[0.5, 0.5, 0.42], [0, 0, 0.3], [1, 0, 0.3], [0, 1, 0.3], [1, 1, 0.3]]
      : [[0.5, 0.5, 0.5]]
    for (const [x, y, r] of puffs) {
      const g = ctx.createRadialGradient(x * s, y * s, 0, x * s, y * s, r * s)
      g.addColorStop(0, tile === 'plush' ? '#d8d8d8' : '#949494')
      g.addColorStop(1, 'rgba(112,112,112,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, s, s)
    }
  }
  addGrain(ctx, s, fuzz)
  cache.set(key, c)
  return c
}

// A normal map worked out from a height tile (wrapping at the edges, so it tiles)
const normals = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()

function normalTile(height: HTMLCanvasElement, strength: number) {
  const hit = normals.get(height)
  if (hit) return hit
  const s = height.width
  const src = height.getContext('2d')!.getImageData(0, 0, s, s).data
  const [c, ctx] = canvas(s)
  const out = ctx.createImageData(s, s)
  const h = (x: number, y: number) => src[(((y + s) % s) * s + ((x + s) % s)) * 4] / 255
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength
      const len = Math.hypot(dx, dy, 1)
      const i = (y * s + x) * 4
      out.data[i] = ((-dx / len) * 0.5 + 0.5) * 255
      out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255 // canvas y points down, texture v up
      out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255
      out.data[i + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
  normals.set(height, c)
  return c
}

// Loose fibers for the mohair halo: short bright strands on black, used as an alpha map
function fuzzTile(s: number) {
  const key = `fuzz-${s}`
  const hit = cache.get(key)
  if (hit) return hit
  const [c, ctx] = canvas(s)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, s, s)
  ctx.lineCap = 'round'
  for (let i = 0; i < s * 6; i++) {
    const x = Math.random() * s
    const y = Math.random() * s
    const a = Math.random() * Math.PI * 2
    const len = s * (0.08 + Math.random() * 0.16)
    const v = 120 + Math.random() * 135
    ctx.strokeStyle = `rgb(${v},${v},${v})`
    ctx.lineWidth = Math.max(1, s / 90)
    for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { // wrap so it tiles
      ctx.beginPath()
      ctx.moveTo(x + ox, y + oy)
      ctx.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len)
      ctx.stroke()
    }
  }
  cache.set(key, c)
  return c
}

// ---------- Textures for one part ----------

function repeated(image: HTMLCanvasElement, around: number, along: number, quality: TextureQuality) {
  const t = new THREE.CanvasTexture(image)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = quality === 'high' ? 8 : 1
  t.repeat.set(Math.max(1, Math.round(around)), Math.max(1, Math.round(along)))
  return t
}

export interface YarnTextures {
  bump?: THREE.Texture   // low quality: a bump map (cheaper)
  normal?: THREE.Texture // high quality: a proper normal map
  fuzz?: THREE.Texture   // mohair halo
}

// `around` and `along`: about how many stitches around and rows along this part, so the "V"s
// follow the pattern's rounds at roughly the real gauge
export function useYarnTextures(fiber: FiberId, quality: TextureQuality, around: number, along: number): YarnTextures {
  const look = FIBER_LOOKS[fiber]
  const textures = useMemo(() => {
    const height = heightTile(look.tile, TILE_SIZE[quality], look.fuzz)
    const result: YarnTextures = quality === 'high'
      ? { normal: repeated(normalTile(height, 6), around, along, quality) }
      : { bump: repeated(height, around, along, quality) }
    if (look.halo > 0) result.fuzz = repeated(fuzzTile(TILE_SIZE[quality]), around * 0.5, along * 0.5, quality)
    return result
  }, [look, quality, around, along])
  useEffect(() => () => Object.values(textures).forEach((t) => t?.dispose()), [textures])
  return textures
}

// A plain white 1×1 texture: with displacementScale it pushes a shell out evenly along the normals
let white: THREE.DataTexture | null = null
export function whiteTexture() {
  if (!white) {
    white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    white.needsUpdate = true
  }
  return white
}
