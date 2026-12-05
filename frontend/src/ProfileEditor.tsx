import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { API_BASE } from './config'
import { DEFAULT_PROFILE, customPath, profileInInches, sampleProfile, snapEnds } from './customShape'
import type { CustomProfile, PartPattern } from './types'

// three.js only loads once the editor opens
const ProfilePreview3D = lazy(() => import('./ProfilePreview3D'))

export interface CustomShapeDraft {
  name: string
  width: number
  height: number
  color: string
  profile: CustomProfile
}

interface Props {
  initial: CustomShapeDraft | null // null = a new shape
  stitchesPerInch: number
  rowsPerInch: number
  onSave: (draft: CustomShapeDraft) => void
  onCancel: () => void
  saveLabel?: string // the main button; by default "Add to canvas" or "Update part"
  heading?: string
  onSaveToLibrary?: (draft: CustomShapeDraft) => Promise<boolean> // "Save to My shapes"
}

const NEW_SHAPE: CustomShapeDraft = { name: 'Custom shape', width: 2, height: 2.5, color: '#b7a3d9', profile: DEFAULT_PROFILE }
const MIN_POINTS = 3
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function ProfileEditor({ initial, stitchesPerInch, rowsPerInch, onSave, onCancel, saveLabel, heading,
  onSaveToLibrary }: Props) {
  const [draft, setDraft] = useState<CustomShapeDraft>(initial ?? NEW_SHAPE)
  const [storing, setStoring] = useState<'idle' | 'busy' | 'done'>('idle')
  const { profile, width: w, height: h } = draft
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef<number | null>(null)

  const setProfile = (next: CustomProfile) => setDraft((d) => ({ ...d, profile: snapEnds(next) }))

  // ---------- Live pattern from the backend (debounced) ----------
  const [pattern, setPattern] = useState<PartPattern | null>(null)
  const [patternError, setPatternError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${API_BASE}/custom-shape`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            gauge: { stitchesPerInch, rowsPerInch },
            profile: profileInInches({ profile, width: w, height: h }),
          }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? 'Something went wrong')
        setPattern(data)
        setPatternError('')
      } catch (e) {
        if (controller.signal.aborted) return
        setPattern(null)
        setPatternError(e instanceof TypeError
          ? 'Start the backend to see the pattern for this shape.'
          : (e as Error).message)
      }
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [profile, w, h, stitchesPerInch, rowsPerInch])

  // Esc closes the editor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  // ---------- Drawing area: inches, center line at x = 0, top at y = 0 ----------
  const pad = Math.max(w, h) * 0.12
  const viewBox = `${-w / 2 - pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`
  const u = Math.max(w, h) / 40 // scales handles and lines with the drawing
  const toScreen = (p: { x: number; y: number }) => ({ x: (p.x * w) / 2, y: p.y * h })

  function toProfile(e: ReactPointerEvent) {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return { x: 0, y: 0 }
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    return { x: clamp(pt.x / (w / 2), 0, 1), y: clamp(pt.y / h, 0, 1) }
  }

  function startDrag(e: ReactPointerEvent, index: number) {
    e.stopPropagation()
    dragging.current = index
    svgRef.current?.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: ReactPointerEvent) {
    const index = dragging.current
    if (index === null) return
    const at = toProfile(e)
    setProfile({ ...profile, points: profile.points.map((p, i) => (i === index ? at : p)) })
  }

  function endDrag(e: ReactPointerEvent) {
    dragging.current = null
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId)
  }

  // Click on the curve: add a point there (between the two control points around it) and drag it
  function addPoint(e: ReactPointerEvent) {
    const at = toProfile(e)
    const { points, segment } = sampleProfile(profile)
    let nearest = 0
    let best = Infinity
    points.forEach((p, i) => {
      const d = Math.hypot(((p.x - at.x) * w) / 2, (p.y - at.y) * h)
      if (d < best) { best = d; nearest = i }
    })
    const insertAt = segment[nearest] + 1
    const next = [...profile.points.slice(0, insertAt), at, ...profile.points.slice(insertAt)]
    setProfile({ ...profile, points: next })
    startDrag(e, insertAt)
  }

  function removePoint(index: number) {
    const last = profile.points.length - 1
    if (index === 0 || index === last || profile.points.length <= MIN_POINTS) return
    setProfile({ ...profile, points: profile.points.filter((_, i) => i !== index) })
  }

  const curve = sampleProfile(profile).points.map(toScreen)
  const curvePath = `M ${curve.map((p) => `${p.x},${p.y}`).join(' L ')}`
  const stitched = pattern?.rounds.filter((r) => /^\w+ \d+:/.test(r)) ?? []
  const widest = Math.max(0, ...stitched.map((r) => Number(/\[(\d+)\]$/.exec(r)?.[1] ?? 0)))
  const gridLines = (span: number) => Array.from({ length: Math.floor(span / 0.5) + 1 }, (_, i) => i * 0.5)

  return (
    <div className="modal-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) onCancel() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="profile-editor-title">
        <h2 id="profile-editor-title">{heading ?? (initial ? 'Edit custom shape' : 'Draw a custom shape')}</h2>
        <p className="muted tip">
          Parts crocheted in the round are always round when you look down on them, because every
          round is a circle. So you only draw the side outline: the right half, from the top of the
          part to the bottom. It's mirrored to show the whole shape.
        </p>

        <div className="editor-grid">
          <div>
            <svg ref={svgRef} className="profile-canvas" viewBox={viewBox}
              onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
              {gridLines(h).map((y) => (
                <line key={`h${y}`} x1={-w / 2 - pad} y1={y} x2={w / 2 + pad} y2={y} stroke="#eadfd6" strokeWidth={u * 0.08} />
              ))}
              {gridLines(w / 2).flatMap((x) => [x, -x]).map((x, i) => (
                <line key={`v${i}`} x1={x} y1={-pad} x2={x} y2={h + pad} stroke="#eadfd6" strokeWidth={u * 0.08} />
              ))}

              {/* the whole silhouette, then the center line */}
              <path d={customPath(profile, 0, h / 2, w, h)} fill={draft.color} fillOpacity={0.35}
                stroke="#3b2f2f" strokeOpacity={0.25} strokeWidth={u * 0.1} />
              <line x1={0} y1={-pad} x2={0} y2={h + pad} stroke="#7a6a62" strokeWidth={u * 0.1}
                strokeDasharray={`${u * 0.5} ${u * 0.4}`} />

              {/* the half you edit: a wide invisible stroke makes the curve easy to click */}
              <path d={curvePath} fill="none" stroke="#c0675b" strokeWidth={u * 0.25} pointerEvents="none" />
              <path d={curvePath} fill="none" stroke="transparent" strokeWidth={u * 1.4}
                style={{ cursor: 'copy' }} onPointerDown={addPoint} />

              {profile.points.map((p, i) => {
                const s = toScreen(p)
                const end = i === 0 || i === profile.points.length - 1
                return (
                  <circle key={i} cx={s.x} cy={s.y} r={u * (end ? 0.75 : 0.65)}
                    fill={end ? '#fff' : '#c0675b'} stroke="#c0675b" strokeWidth={u * 0.2}
                    style={{ cursor: 'grab' }}
                    onPointerDown={(e) => startDrag(e, i)}
                    onDoubleClick={() => removePoint(i)}>
                    <title>{end ? 'End point' : 'Drag to move, double-click to remove'}</title>
                  </circle>
                )
              })}

              <text x={-w / 2 - pad * 0.8} y={-pad * 0.35} fontSize={u * 0.9} fill="#7a6a62">top</text>
              <text x={-w / 2 - pad * 0.8} y={h + pad * 0.7} fontSize={u * 0.9} fill="#7a6a62">bottom</text>
            </svg>
            <p className="hint">Drag points to shape it · click the curve to add a point · double-click a point to remove it</p>
          </div>

          <div className="editor-side">
            <div className="editor-preview">
              <Suspense fallback={<p className="muted preview3d-loading">Loading 3D…</p>}>
                <ProfilePreview3D profile={profile} width={w} height={h} color={draft.color} />
              </Suspense>
            </div>

            <div className="row">
              <label className="check">
                <input type="checkbox" checked={profile.openTop}
                  onChange={(e) => setProfile({ ...profile, openTop: e.target.checked })} />
                Open top
              </label>
              <label className="check">
                <input type="checkbox" checked={profile.openBottom}
                  onChange={(e) => setProfile({ ...profile, openBottom: e.target.checked })} />
                Open bottom
              </label>
            </div>
            <p className="muted tip">Closed ends snap to the center line. Mark an end open for parts that get sewn on.</p>

            <label>
              Name
              <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <div className="row">
              <label>
                Width (in)
                <input type="number" min="0.25" step="0.25" value={w}
                  onChange={(e) => { const v = Number(e.target.value); if (v > 0) setDraft({ ...draft, width: v }) }} />
              </label>
              <label>
                Height (in)
                <input type="number" min="0.25" step="0.25" value={h}
                  onChange={(e) => { const v = Number(e.target.value); if (v > 0) setDraft({ ...draft, height: v }) }} />
              </label>
              <label>
                Color
                <input type="color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
              </label>
            </div>

            <div className="editor-pattern">
              {patternError && <p className="muted">{patternError}</p>}
              {pattern && (
                <>
                  <p className="muted">{stitched.length} rounds · widest {widest} sts</p>
                  {pattern.warnings?.map((warning) => <p key={warning} className="warning">⚠️ {warning}</p>)}
                  <ol className="editor-rounds">{pattern.rounds.map((r, i) => <li key={i}>{r}</li>)}</ol>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="actions">
          <button className="secondary" onClick={onCancel}>Cancel</button>
          {onSaveToLibrary && (
            <button className="secondary" disabled={storing === 'busy'} title="Keep this shape to reuse in any design"
              onClick={async () => { setStoring('busy'); setStoring((await onSaveToLibrary(draft)) ? 'done' : 'idle') }}>
              {storing === 'busy' ? 'Saving…' : storing === 'done' ? 'Saved to My shapes ✓' : 'Save to My shapes'}
            </button>
          )}
          <button onClick={() => onSave(draft)}>{saveLabel ?? (initial ? 'Update part' : 'Add to canvas')}</button>
        </div>
      </div>
    </div>
  )
}
