import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ShapeGraphic } from './ShapeGraphic'
import { kindInfo } from './library'
import type { BuilderPart, CustomProfile } from './types'

// Small drawings of a design or a custom shape: shown in the template picker, and rasterized to
// a PNG thumbnail for the saved library.

type Drawn = Pick<BuilderPart, 'id' | 'type' | 'kind' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'color' | 'profile'>

// The parts as they look on the 2D canvas, fitted to the drawing
export function PartsDrawing({ parts, size = 64 }: { parts: Drawn[]; size?: number }) {
  if (parts.length === 0) return <svg viewBox="0 0 1 1" width={size} height={size} aria-hidden="true" />
  const reach = (p: Drawn) => Math.max(p.width, p.height) / 2
  const xs = parts.flatMap((p) => [p.x - reach(p), p.x + reach(p)])
  const ys = parts.flatMap((p) => [p.y - reach(p), p.y + reach(p)])
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const span = Math.max(Math.max(...xs) - left, Math.max(...ys) - top)
  const pad = span * 0.06
  // centered in a square
  const ox = left - pad - (span - (Math.max(...xs) - left)) / 2
  const oy = top - pad - (span - (Math.max(...ys) - top)) / 2
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${ox} ${oy} ${span + 2 * pad} ${span + 2 * pad}`}
      width={size} height={size} aria-hidden="true">
      {parts.map((p) => (
        <g key={p.id} transform={`rotate(${p.rotation} ${p.x} ${p.y})`}>
          <ShapeGraphic type={p.type} look={kindInfo(p).look} profile={p.profile} cx={p.x} cy={p.y}
            width={p.width} height={p.height} color={p.color} stroke={span * 0.012} />
        </g>
      ))}
    </svg>
  )
}

// A custom shape on its own
export function ShapeDrawing({ shape, size = 64 }: {
  shape: { width: number; height: number; color: string; profile: CustomProfile }; size?: number
}) {
  return (
    <PartsDrawing size={size} parts={[{ id: 1, type: 'oval', kind: 'custom', x: 0, y: 0, rotation: 0, ...shape }]} />
  )
}

const THUMB_PX = 240
const PAPER = '#fffdfb'

// Draw an SVG element to a PNG data URL (null if the browser can't)
export async function snapshot(drawing: ReactElement<{ size?: number }>): Promise<string | null> {
  try {
    const host = document.createElement('div')
    const root = createRoot(host)
    flushSync(() => root.render(drawing))
    const svg = host.innerHTML
    root.unmount()
    if (!svg.startsWith('<svg')) return null

    const image = new Image()
    image.decoding = 'async'
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    await image.decode()

    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = THUMB_PX
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, THUMB_PX, THUMB_PX)
    ctx.drawImage(image, 0, 0, THUMB_PX, THUMB_PX)
    // WebP is much smaller; browsers without it hand back PNG
    const webp = canvas.toDataURL('image/webp', 0.86)
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

export const designThumbnail = (parts: Drawn[]) => snapshot(<PartsDrawing parts={parts} size={THUMB_PX} />)
export const shapeThumbnail = (shape: Parameters<typeof ShapeDrawing>[0]['shape']) =>
  snapshot(<ShapeDrawing shape={shape} size={THUMB_PX} />)
