import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ShapeGraphic } from './ShapeGraphic'
import { boundingHalfSize } from './assembly'
import { kindInfo } from './library'
import { resize } from './sizeLimits'
import type { PartLimits } from './sizeLimits'
import { aspectLock } from './types'
import type { BuilderPart } from './types'

interface Props {
  parts: BuilderPart[]
  onChange: (parts: BuilderPart[]) => void
  onGesture?: (phase: 'start' | 'end') => void // a drag began or ended (one undo step)
  selectedId: number | null
  onSelect: (id: number | null) => void
  size: number // canvas size in inches
  limitsFor?: (part: BuilderPart) => PartLimits | null // real crochet sizes to snap to
  flagged?: Set<number>                                // parts too small for their yarn
  onTooSmall?: (part: BuilderPart) => void             // a resize was stopped at the minimum
  onLongPress?: (id: number) => void                   // touch: a part was held without moving
}

interface Drag {
  mode: 'move' | 'resize' | 'rotate'
  id: number
  startX: number
  startY: number
  original: BuilderPart
}

// Touch screens: holding a part this long without moving it counts as a long-press
const LONG_PRESS_MS = 500
const LONG_PRESS_SLOP = 8 // px a finger may wobble and still be "holding"

const snap = (value: number, step: number) => Math.round(value / step) * step
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const toRadians = (degrees: number) => (degrees * Math.PI) / 180

const two = (v: number) => Math.round(v * 100) / 100

function sizeLabel(p: BuilderPart) {
  const size = aspectLock(p.type) !== null ? `${two(p.width)}" diameter` : `${two(p.width)}" × ${two(p.height)}"`
  return p.rotation ? `${size} · ${p.rotation}°` : size
}

export function Builder({ parts, onChange, onGesture, selectedId, onSelect, size, limitsFor, flagged, onTooSmall,
  onLongPress }: Props) {
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const press = useRef<{ timer: number; x: number; y: number } | null>(null)

  function cancelPress() {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
  }
  useEffect(() => cancelPress, [])

  // A finger (or pen) down on a part: if it stays put, it's a long-press rather than a drag
  function startPress(e: ReactPointerEvent, part: BuilderPart) {
    cancelPress()
    if (e.pointerType === 'mouse' || !onLongPress) return
    const id = part.id
    press.current = {
      x: e.clientX, y: e.clientY,
      timer: window.setTimeout(() => { press.current = null; onLongPress(id) }, LONG_PRESS_MS),
    }
  }
  const u = size / 40 // scales text and handles with the canvas size

  function toInches(e: ReactPointerEvent) {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return { x: 0, y: 0 }
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    return { x: point.x, y: point.y }
  }

  function startDrag(e: ReactPointerEvent, part: BuilderPart, mode: Drag['mode']) {
    e.stopPropagation()
    onSelect(part.id)
    onGesture?.('start')
    const { x, y } = toInches(e)
    drag.current = { mode, id: part.id, startX: x, startY: y, original: part }
    svgRef.current?.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: ReactPointerEvent) {
    const p = press.current
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > LONG_PRESS_SLOP) cancelPress()
    const d = drag.current
    if (!d) return
    const { x, y } = toInches(e)
    const dx = x - d.startX
    const dy = y - d.startY
    const o = d.original
    let updated: BuilderPart

    if (d.mode === 'move') {
      updated = {
        ...o,
        x: clamp(snap(o.x + dx, 0.125), 0, size),
        y: clamp(snap(o.y + dy, 0.125), 0, size),
      }
    } else if (d.mode === 'rotate') {
      // Angle from the part's center to the mouse; snaps to 15° (hold Shift for free rotation)
      const angle = (Math.atan2(y - o.y, x - o.x) * 180) / Math.PI + 90
      const snapped = e.shiftKey ? Math.round(angle) : snap(angle, 15)
      const rotation = (((snapped + 180) % 360) + 360) % 360 - 180
      updated = { ...o, rotation }
    } else {
      // Resize in the part's own (rotated) direction; the opposite corner stays put
      const t = toRadians(o.rotation)
      const cos = Math.cos(t)
      const sin = Math.sin(t)
      const localDx = dx * cos + dy * sin
      const localDy = -dx * sin + dy * cos
      const lock = aspectLock(o.type)
      const limits = limitsFor?.(o) ?? null
      let w: number
      let h: number
      if (limits) {
        // snap to sizes the pattern can really make: whole increase rounds across, whole rows down
        let askW = Math.max(0.05, o.width + localDx)
        const askH = Math.max(0.05, o.height + localDy)
        if (lock !== null) askW = Math.max(askW, askH / lock)
        const next = resize(o, limits, askW, askH)
        if (next.tooSmall) onTooSmall?.(o)
        w = next.width
        h = next.height
      } else {
        w = Math.max(0.25, snap(o.width + localDx, 0.25))
        h = Math.max(0.25, snap(o.height + localDy, 0.25))
        if (lock !== null) {
          w = Math.max(w, snap(h / lock, 0.25))
          h = w * lock
        }
      }
      const dw = (w - o.width) / 2
      const dh = (h - o.height) / 2
      updated = { ...o, width: w, height: h, x: o.x + dw * cos - dh * sin, y: o.y + dw * sin + dh * cos }
    }
    onChange(parts.map((p) => (p.id === d.id ? updated : p)))
  }

  function endDrag(e: ReactPointerEvent) {
    cancelPress()
    if (!drag.current) return
    drag.current = null
    onGesture?.('end')
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId)
    }
  }

  const selected = parts.find((p) => p.id === selectedId)
  const half = selected ? boundingHalfSize(selected) : null
  const gridLines = Array.from({ length: Math.floor(size) + 1 }, (_, i) => i)

  return (
    <svg
      ref={svgRef}
      className="canvas"
      viewBox={`0 0 ${size} ${size}`}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerDown={() => onSelect(null)}
      // a long-press would otherwise open the browser's own menu
      onContextMenu={(e) => e.preventDefault()}
    >
      <rect x={0} y={0} width={size} height={size} style={{ fill: 'var(--paper)' }} />

      {gridLines.map((i) => (
        <g key={i}>
          <line x1={i} y1={0} x2={i} y2={size} style={{ stroke: 'var(--paper-grid)' }} strokeWidth={u * 0.06} />
          <line x1={0} y1={i} x2={size} y2={i} style={{ stroke: 'var(--paper-grid)' }} strokeWidth={u * 0.06} />
          {i > 0 && i < size && (
            <text x={u * 0.3} y={i - u * 0.2} fontSize={u * 0.7} style={{ fill: 'var(--paper-label)' }}>{`${i}"`}</text>
          )}
        </g>
      ))}

      {parts.map((p) => (
        <g key={p.id}>
          <g transform={`rotate(${p.rotation} ${p.x} ${p.y})`}
            onPointerDown={(e) => { startDrag(e, p, 'move'); startPress(e, p) }} style={{ cursor: 'move' }}>
            <ShapeGraphic type={p.type} look={kindInfo(p).look} profile={p.profile} cx={p.x} cy={p.y} width={p.width} height={p.height}
              color={p.color} stroke={u * 0.12} />
          </g>
          {/* too small to crochet in its yarn: a dashed warning ring and a "!" */}
          {flagged?.has(p.id) && (
            <g transform={`rotate(${p.rotation} ${p.x} ${p.y})`} pointerEvents="none" className="too-small-mark">
              <rect x={p.x - p.width / 2 - u * 0.4} y={p.y - p.height / 2 - u * 0.4}
                width={p.width + u * 0.8} height={p.height + u * 0.8} rx={u * 0.6}
                fill="none" strokeWidth={u * 0.14} strokeDasharray={`${u * 0.5} ${u * 0.35}`}
                style={{ stroke: 'var(--paper-warn)' }} />
              <circle cx={p.x + p.width / 2 + u * 0.4} cy={p.y - p.height / 2 - u * 0.4} r={u * 0.75}
                style={{ fill: 'var(--paper-warn)' }} />
              <text x={p.x + p.width / 2 + u * 0.4} y={p.y - p.height / 2 - u * 0.4 + u * 0.38} textAnchor="middle"
                fontSize={u * 1.1} fontWeight={700} style={{ fill: 'var(--paper)' }}>!</text>
            </g>
          )}
          {/* small parts like eyes only show their name when selected, so labels don't pile up */}
          {(Math.min(p.width, p.height) >= 0.6 || p.id === selectedId) && (
            <text x={p.x} y={p.y + u * 0.35} textAnchor="middle" fontSize={u * 0.9}
              style={{ fill: 'var(--paper-ink)' }} pointerEvents="none">{p.name}</text>
          )}
        </g>
      ))}

      {selected && half && (
        <g>
          <g transform={`rotate(${selected.rotation} ${selected.x} ${selected.y})`}>
            {/* dashed outline */}
            <rect
              x={selected.x - selected.width / 2} y={selected.y - selected.height / 2}
              width={selected.width} height={selected.height}
              fill="none" style={{ stroke: 'var(--paper-select)' }} strokeWidth={u * 0.1}
              strokeDasharray={`${u * 0.4} ${u * 0.3}`} pointerEvents="none"
            />
            {/* rotate handle (circle above the part) */}
            <line
              x1={selected.x} y1={selected.y - selected.height / 2}
              x2={selected.x} y2={selected.y - selected.height / 2 - u * 1.6}
              style={{ stroke: 'var(--paper-select)' }} strokeWidth={u * 0.1} pointerEvents="none"
            />
            <circle
              cx={selected.x} cy={selected.y - selected.height / 2 - u * 1.6} r={u * 0.55}
              strokeWidth={u * 0.15} style={{ fill: 'var(--paper)', stroke: 'var(--paper-select)', cursor: 'grab' }}
              onPointerDown={(e) => startDrag(e, selected, 'rotate')}
            />
            {/* resize handle (square at bottom-right) */}
            <rect
              x={selected.x + selected.width / 2 - u * 0.6} y={selected.y + selected.height / 2 - u * 0.6}
              width={u * 1.2} height={u * 1.2} style={{ fill: 'var(--paper-select)', cursor: 'nwse-resize' }}
              onPointerDown={(e) => startDrag(e, selected, 'resize')}
            />
          </g>
          <text x={selected.x} y={selected.y + half.hh + u * 1.3} textAnchor="middle"
            fontSize={u * 0.8} style={{ fill: 'var(--paper-select)' }} pointerEvents="none">
            {sizeLabel(selected)}
          </text>
        </g>
      )}
    </svg>
  )
}