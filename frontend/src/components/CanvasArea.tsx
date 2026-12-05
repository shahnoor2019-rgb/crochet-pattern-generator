import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import {
  AlertTriangle, ArrowUpToLine, Box, Columns2, Copy, FlipHorizontal2, Info, LayoutTemplate, Magnet, Maximize, Minus,
  Move3d, Plus, Rotate3d, Shapes, SlidersHorizontal, Square, Trash2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Builder } from '../Builder'
import { boundsOf, listNames } from '../scaleDesign'
import type { GizmoMode, TextureQuality } from '../Preview3D'
import type { Project } from '../useProject'
import { IconButton } from './IconButton'
import { Logo } from './Logo'

// three.js is big, so the 3D preview loads separately after the page is up
const Preview3D = lazy(() => import('../Preview3D'))

export type View = '2d' | '3d' | 'split'

export const ZOOM_MIN = 0.5
export const ZOOM_MAX = 3

// How much of the stage the design fills after "Fit to screen"
const FIT_FILL = 0.85

interface Props {
  project: Project
  view: View
  onView: (view: View) => void
  zoom: number
  onZoom: (zoom: number) => void
  gizmo: GizmoMode
  onGizmo: (mode: GizmoMode) => void
  snap: boolean
  onSnap: (snap: boolean) => void
  quality: TextureQuality
  onQuality: (quality: TextureQuality) => void
  onTemplates: () => void
  onOpenLibrary: () => void
  onOpenInspector: () => void
}

const VIEWS: { id: View; label: string; icon: typeof Square }[] = [
  { id: '2d', label: '2D', icon: Square },
  { id: '3d', label: '3D', icon: Box },
  { id: 'split', label: 'Split', icon: Columns2 },
]

// A button in the phone's floating part bar: icon over a short label, big enough to tap
function BarButton({ icon: Icon, label, title, onClick, danger = false }: {
  icon: LucideIcon; label: string; title?: string; onClick: () => void; danger?: boolean
}) {
  return (
    <button type="button" className={`bar-btn ${danger ? 'danger' : ''}`} onClick={onClick} aria-label={title ?? label}>
      <Icon size={20} aria-hidden="true" />
      <span aria-hidden="true">{label}</span>
    </button>
  )
}

export function CanvasArea({ project, view, onView, zoom, onZoom, gizmo, onGizmo, snap, onSnap, quality, onQuality,
  onTemplates, onOpenLibrary, onOpenInspector }: Props) {
  const show2d = view !== '3d'
  const show3d = view !== '2d'
  const step = (by: number) => onZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((zoom + by) * 4) / 4)))
  const empty = project.parts.length === 0

  // ---------- Keeping the design in view ----------
  const stageRef = useRef<HTMLDivElement>(null)
  // the latest parts, read when centering; centering doesn't re-run on every drag
  const partsRef = useRef(project.parts)
  useLayoutEffect(() => { partsRef.current = project.parts }, [project.parts])
  const size = project.canvasSize

  // The zoom at which the whole design fills most of the 2D stage
  function fitZoom(): number {
    const stage = stageRef.current
    const b = boundsOf(partsRef.current)
    const paper = stage?.querySelector('svg.canvas')
    if (!stage || !b || !paper) return 1
    // the paper is a square sized to the stage's shorter side × zoom; at zoom 1 it measures this
    const paperAt1 = paper.getBoundingClientRect().width / zoom
    const across = (Math.max(b.width, 0.25) / size) * paperAt1
    const down = (Math.max(b.height, 0.25) / size) * paperAt1
    const z = FIT_FILL * Math.min(stage.clientWidth / across, stage.clientHeight / down)
    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.floor(z * 20) / 20))
  }

  // Scroll so the design's center is in the middle of the stage. Runs when the zoom, the canvas
  // size or the view changes, and after a fit; not while you drag parts around.
  useLayoutEffect(() => {
    const stage = stageRef.current
    const paper = stage?.querySelector('svg.canvas')
    const b = boundsOf(partsRef.current)
    if (!stage || !paper) return
    const cx = b ? b.cx : size / 2
    const cy = b ? b.cy : size / 2
    const box = paper.getBoundingClientRect()
    const frame = stage.getBoundingClientRect()
    const x = stage.scrollLeft + box.left - frame.left + (cx / size) * box.width
    const y = stage.scrollTop + box.top - frame.top + (cy / size) * box.height
    stage.scrollLeft = x - stage.clientWidth / 2
    stage.scrollTop = y - stage.clientHeight / 2
  }, [zoom, size, show2d, project.fitRequest])

  // A template was loaded, the design rescaled or a saved design opened: fit it to the screen
  useEffect(() => {
    if (project.fitRequest > 0) onZoom(fitZoom())
  }, [project.fitRequest])

  // Messages like "Too small for super bulky chenille…" fade out after a few seconds.
  // "Body deleted. Undo" stays a little longer, to give time to reach the button.
  const [notice, setNotice] = useState(project.notice)
  useEffect(() => {
    setNotice(project.notice)
    if (!project.notice) return
    const long = project.notice.text.length > 90 || project.notice.undo
    const timer = setTimeout(() => setNotice(null), long ? 7000 : 4000)
    return () => clearTimeout(timer)
  }, [project.notice])

  // Touch: a long-press selects the part and gives the part bar a little bounce, so you see
  // where its actions are. A buzz too, where the phone supports it.
  const [pressed, setPressed] = useState(0)
  function onLongPress(id: number) {
    project.setSelectedId(id)
    setPressed((n) => n + 1)
    navigator.vibrate?.(15)
  }
  const selected = project.selected

  return (
    <section className="canvas-area" aria-label="Canvas">
      <div className="canvas-toolbar">
        <div className="pill-group" role="group" aria-label="View">
          {VIEWS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={view === id ? 'on' : ''} aria-pressed={view === id}
              onClick={() => onView(id)} data-tip={`${label} view`}>
              <Icon size={16} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </div>

        <div className="pill-group" role="group" aria-label="Zoom">
          <IconButton icon={Minus} label="Zoom out" shortcut="−" onClick={() => step(-0.25)} disabled={zoom <= ZOOM_MIN} />
          <button type="button" className="zoom-level tabular" onClick={() => onZoom(1)} data-tip="Reset zoom">
            {Math.round(zoom * 100)}%
          </button>
          <IconButton icon={Plus} label="Zoom in" shortcut="+" onClick={() => step(0.25)} disabled={zoom >= ZOOM_MAX} />
          <IconButton icon={Maximize} label="Fit to screen" shortcut="0" onClick={project.requestFit} />
        </div>

        {show3d && (
          <div className="pill-group" role="group" aria-label="3D tools">
            <button type="button" className={gizmo === 'translate' ? 'on' : ''} aria-pressed={gizmo === 'translate'}
              onClick={() => onGizmo('translate')} data-tip="Move in 3D (W)">
              <Move3d size={16} aria-hidden="true" /><span className="hide-narrow">Move</span>
            </button>
            <button type="button" className={gizmo === 'rotate' ? 'on' : ''} aria-pressed={gizmo === 'rotate'}
              onClick={() => onGizmo('rotate')} data-tip="Rotate in 3D (E)">
              <Rotate3d size={16} aria-hidden="true" /><span className="hide-narrow">Rotate</span>
            </button>
            <button type="button" className={snap ? 'on' : ''} aria-pressed={snap} onClick={() => onSnap(!snap)}
              data-tip="Snap to surface while moving">
              <Magnet size={16} aria-hidden="true" /><span className="hide-narrow">Snap</span>
            </button>
            <button type="button" className="quality" onClick={() => onQuality(quality === 'high' ? 'low' : 'high')}
              data-tip="Texture quality: Low runs smoother on phones">
              <span className="tabular">{quality === 'high' ? 'HQ' : 'LQ'}</span>
            </button>
          </div>
        )}
      </div>

      <div className={`stages stages-${view}`}>
        {show2d && (
          <div className="stage stage-2d" ref={stageRef} style={{ '--zoom': zoom } as CSSProperties}>
            <div className="paper-wrap">
              <Builder parts={project.parts} onChange={project.setPartsByGesture} onGesture={project.onGesture}
                selectedId={project.selectedId} onSelect={project.setSelectedId} size={project.canvasSize}
                limitsFor={project.limitsFor} flagged={project.tooSmallIds} onTooSmall={project.onTooSmall}
                onLongPress={onLongPress} />
            </div>
          </div>
        )}
        {show3d && (
          <div className="stage stage-3d">
            <Suspense fallback={<p className="stage-loading muted">Loading 3D…</p>}>
              <Preview3D parts={project.parts} selectedId={project.selectedId} onSelect={project.setSelectedId}
                size={project.canvasSize} stitchesPerInch={project.gauge.stitchesPerInch}
                rowsPerInch={project.gauge.rowsPerInch} mode={gizmo} snap={snap} onEdit={project.editPart}
                onGesture={project.onGesture} fiber={project.yarn.fiber} quality={quality} zoom={zoom} />
            </Suspense>
            {view === 'split' && <span className="stage-label">3D · drag to spin</span>}
          </div>
        )}

        {project.offCanvas.length > 0 && !notice && (
          <div className="canvas-notice canvas-alert" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              {listNames(project.offCanvas.map((p) => p.name))} {project.offCanvas.length === 1 ? 'is' : 'are'} off the canvas.
            </span>
            <button type="button" className="link" onClick={project.bringBack}>Bring back</button>
          </div>
        )}

        {notice && (
          <div className="canvas-notice" role="status" key={notice.id}>
            <Info size={18} aria-hidden="true" /><span>{notice.text}</span>
            {notice.undo && <button type="button" className="link notice-action" onClick={project.undoDelete}>Undo</button>}
          </div>
        )}

        {empty && (
          <div className="empty-state">
            <Logo size={56} />
            <h2>Pick a template or add a shape to start</h2>
            <p className="muted">Build your amigurumi from parts, then turn it into a full pattern.</p>
            <div className="empty-actions">
              <IconButton icon={LayoutTemplate} label="Browse templates" showLabel variant="primary" onClick={onTemplates} />
              <IconButton icon={Shapes} label="Add a shape" showLabel variant="soft" onClick={onOpenLibrary} />
            </div>
          </div>
        )}
      </div>

      {/* phones: the panels are bottom sheets, opened from here. With a part selected, its actions
          take their place, since there's no keyboard for Delete or Duplicate. */}
      <div className="fab-row">
        {selected ? (
          <div className={`part-bar ${pressed ? 'pressed' : ''}`} key={pressed} role="toolbar"
            aria-label={`Actions for ${selected.name}`}>
            <BarButton icon={Copy} label="Duplicate" onClick={project.duplicateSelected} />
            <BarButton icon={FlipHorizontal2} label="Mirror copy" title="Mirror copy to the other side"
              onClick={project.mirrorSelected} />
            <BarButton icon={ArrowUpToLine} label="To front" title="Bring to front" onClick={project.bringToFront} />
            <BarButton icon={SlidersHorizontal} label="Edit" title={`Edit ${selected.name}`} onClick={onOpenInspector} />
            <BarButton icon={Trash2} label="Delete" title={`Delete ${selected.name}`} danger onClick={project.deleteSelected} />
          </div>
        ) : (
          <>
            <IconButton icon={Shapes} label="Parts" showLabel variant="primary" onClick={onOpenLibrary} />
            <IconButton icon={SlidersHorizontal} label="Project" showLabel variant="soft" onClick={onOpenInspector} />
          </>
        )}
      </div>
    </section>
  )
}
