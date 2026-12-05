import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  AlertTriangle, ArrowUpToLine, BookOpen, Copy, Eye, FlipHorizontal2, LocateFixed, Maximize2, PanelRightClose,
  PenLine, RotateCcw, Shapes, Trash2, X,
} from 'lucide-react'
import { KINDS } from '../library'
import { EMBROIDERY_SWAP, inches, smallest } from '../sizeLimits'
import type { PartLimits } from '../sizeLimits'
import { aspectLock } from '../types'
import type { BuilderPart } from '../types'
import type { Project } from '../useProject'
import { MAX_CANVAS, listNames } from '../scaleDesign'
import { useStoredState } from '../useStoredState'
import { describeGauge, designSize, hookLabel, partYarnLabel, yarnLabel } from '../yarn'
import { WEIGHTS } from '../yarnData'
import type { WeightId } from '../yarnData'
import { IconButton } from './IconButton'
import { shortcut } from './keys'
import { YarnIcon } from './YarnIcon'

// Colors one click away: the pastels, the template yarn colors, black and white
const SWATCHES = ['#f4a6b8', '#c9b8f0', '#b8e6d2', '#fce7a8', '#b8d8f0', '#ffcfb0',
  '#b98a5e', '#d6a46a', '#f1dcc0', '#9e9a94', '#f6d84c', '#f0922b', '#1d1714', '#ffffff']

interface Props {
  project: Project
  onSaveShape: (part: BuilderPart) => void // a drawn part to My shapes
  onCollapse: () => void
  sheet: boolean
  onYarn: () => void
  onMakePattern: () => void
  onStartOver: () => void // opens the template chooser
  onDelete: () => void // deletes the selected part (and closes the sheet, so its Undo notice shows)
}

function NumberField({ label, value, onChange, step = 0.25, min, suffix, hint }: {
  label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; suffix?: string; hint?: string
}) {
  return (
    <label className="field" title={hint}>
      <span>{label}</span>
      <span className="field-input">
        <input type="number" className="tabular" value={value} step={step} min={min}
          onChange={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && !Number.isNaN(v)) onChange(v) }} />
        {suffix && <span className="suffix" aria-hidden="true">{suffix}</span>}
      </span>
    </label>
  )
}

const two = (v: number) => String(Math.round(v * 100) / 100)

// A number that's applied on Enter, on leaving the field, or with the spinner arrows, not on every
// keystroke: typing "12" shouldn't scale the design to 1 inch on the way
function CommitField({ label, value, onCommit, step, min, hint }: {
  label: string; value: number; onCommit: (v: number) => void; step: number; min: number; hint?: string
}) {
  const [draft, setDraft] = useState(two(value))
  useEffect(() => setDraft(two(value)), [value])
  const commit = (text: string) => {
    const v = Number(text)
    if (text !== '' && !Number.isNaN(v) && v >= min) onCommit(v)
    else setDraft(two(value))
  }
  return (
    <label className="field" title={hint}>
      <span>{label}</span>
      <span className="field-input">
        <input type="number" className="tabular" value={draft} step={step} min={min}
          onChange={(e) => {
            setDraft(e.target.value)
            // a spinner arrow moves exactly one step from the current value: apply it straight away
            const v = Number(e.target.value)
            if (Math.abs(Math.abs(v - value) - step) < 1e-6) onCommit(v)
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') commit((e.target as HTMLInputElement).value) }} />
        <span className="suffix" aria-hidden="true">in</span>
      </span>
    </label>
  )
}

// A size typed in inches. While typing nothing jumps around; on Enter or leaving the field it's
// snapped to the nearest size the pattern can make. The spinner arrows step one round or row at a time.
function SizeField({ label, value, onCommit, limits, axis }: {
  label: string; value: number; onCommit: (v: number) => void; limits: PartLimits | null; axis: 'width' | 'height'
}) {
  const [draft, setDraft] = useState(two(value))
  useEffect(() => setDraft(two(value)), [value])
  const step = limits ? (axis === 'width' && !limits.eitherSide ? limits.widthStep : limits.heightStep) : 0.25
  const min = limits ? (axis === 'width' ? limits.minWidth : limits.minHeight) || undefined : 0.25
  const commit = (text: string) => {
    const v = Number(text)
    if (text !== '' && !Number.isNaN(v) && v > 0) onCommit(v)
    else setDraft(two(value))
  }
  return (
    <label className="field">
      <span>{label}</span>
      <span className="field-input">
        <input type="number" className="tabular" value={draft} step={step} min={min}
          onChange={(e) => {
            setDraft(e.target.value)
            // the spinner arrows land on whole steps: apply those straight away
            const v = Number(e.target.value)
            if (limits && v > 0 && Math.abs(v / step - Math.round(v / step)) < 0.02) onCommit(v)
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') commit((e.target as HTMLInputElement).value) }} />
        <span className="suffix" aria-hidden="true">in</span>
      </span>
    </label>
  )
}

// "Drawn 2.7 in → crochets to about 2.9 in (19 rounds)"
function FinishedSize({ part, project }: { part: BuilderPart; project: Project }) {
  const check = project.checks.get(part.id)
  const l = project.limitsFor(part)
  if (!check || !l) return null
  const both = l.height === 'ROWS' || l.eitherSide
  const size = (w: number, h: number) => (both ? `${two(w)} × ${two(h)} in` : inches(w).replace('.0 in', ' in'))
  const same = Math.abs(check.finishedWidth - part.width) < 0.02 && (!both || Math.abs(check.finishedHeight - part.height) < 0.02)
  const rounds = `${check.rounds} ${check.rounds === 1 ? 'round' : 'rounds'}, about ${Math.max(1, Math.round(check.yards))} yd`
  return (
    <p className="size-finished small tabular">
      {same ? <>Crochets to about {size(check.finishedWidth, check.finishedHeight)} ({rounds})</>
        : <>Drawn {size(part.width, part.height)} → crochets to about {size(check.finishedWidth, check.finishedHeight)} ({rounds})</>}
    </p>
  )
}

// Too small for its yarn: why, and three ways out
function TooSmall({ part, project }: { part: BuilderPart; project: Project }) {
  const l = project.limitsFor(part)
  if (!l || !project.tooSmallIds.has(part.id)) return null
  const swap = EMBROIDERY_SWAP[part.kind]
  return (
    <div className="size-alert" role="alert">
      <p><AlertTriangle size={16} aria-hidden="true" /> {project.smallMessage(part)}</p>
      <div className="size-fixes">
        <button type="button" className="btn btn-soft" onClick={() => project.enlargeToMinimum([part.id])}>
          <Maximize2 size={16} aria-hidden="true" /><span>Enlarge to {smallest(l)}</span>
        </button>
        {swap && (
          <button type="button" className="btn btn-soft" onClick={() => project.swapForEmbroidery(part.id)}>
            <Eye size={16} aria-hidden="true" /><span>{swap === 'safetyEye' ? 'Use a safety eye instead' : 'Embroider it instead'}</span>
          </button>
        )}
        <button type="button" className="btn btn-soft" onClick={() => void project.thinnerYarnFor(part.id)}>
          <YarnIcon size={16} aria-hidden="true" /><span>Use a thinner yarn for this part</span>
        </button>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="section" open>
      <summary>{title}</summary>
      <div className="section-body">{children}</div>
    </details>
  )
}

export function Inspector({ project, onCollapse, sheet, onYarn, onMakePattern, onSaveShape, onStartOver, onDelete }: Props) {
  const p = project.selected
  const head = (title: string) => (
    <header className="panel-head">
      <h2>{title}</h2>
      <IconButton icon={sheet ? X : PanelRightClose} label={sheet ? 'Close' : 'Hide inspector'} onClick={onCollapse} />
    </header>
  )

  // big parts, from the backend's check: "needs about 140 rounds and 400 yd"
  const bigParts = project.parts.flatMap((part) => {
    const warning = project.checks.get(part.id)?.warnings.find((w) => w.startsWith('This part needs'))
    return warning ? [{ part, warning }] : []
  })

  // What "Project size" changes: the design itself (its finished height), or only the drawing area
  const [sizeMode, setSizeMode] = useStoredState<'scale' | 'canvas'>('crochet.v2.sizeMode', 'scale')

  if (!p) {
    const size = designSize(project.parts)
    const hasParts = project.parts.length > 0
    const scaling = sizeMode === 'scale' && hasParts
    return (
      <>
        {head('Project')}
        <div className="panel-scroll">
          <Section title="Size">
            {hasParts && (
              <div className="pill-group size-mode" role="group" aria-label="What Project size changes">
                <button type="button" className={sizeMode === 'scale' ? 'on' : ''} aria-pressed={sizeMode === 'scale'}
                  onClick={() => setSizeMode('scale')}>Scale design</button>
                <button type="button" className={sizeMode === 'canvas' ? 'on' : ''} aria-pressed={sizeMode === 'canvas'}
                  onClick={() => setSizeMode('canvas')}>Resize canvas only</button>
              </div>
            )}
            {scaling ? (
              <CommitField label="Project size (finished height)" step={0.5} min={0.5}
                value={Math.round(project.designHeight * 10) / 10}
                hint="How tall the finished toy is. Every part grows or shrinks together."
                onCommit={(v) => project.scaleDesignTo(Math.min(v, MAX_CANVAS / 1.25))} />
            ) : (
              <CommitField label="Canvas size" step={1} min={2} value={project.projectSize}
                hint="How big the drawing area is. Your design keeps its size."
                onCommit={(v) => project.resizeCanvas(Math.min(MAX_CANVAS, Math.round(v)))} />
            )}
            {hasParts && (
              <p className="muted small">
                Your design: about {Math.round(size.height * 2) / 2}" tall × {Math.round(size.width * 2) / 2}" wide
                {scaling ? ` on a ${project.projectSize}" canvas` : ''}
              </p>
            )}
          </Section>

          {project.offCanvas.length > 0 && (
            <Section title="Off the canvas">
              <p className="small">
                {listNames(project.offCanvas.map((part) => part.name))} {project.offCanvas.length === 1 ? 'is' : 'are'} outside
                the canvas.
              </p>
              <button type="button" className="btn btn-soft btn-block" onClick={project.bringBack}>
                <LocateFixed size={16} aria-hidden="true" /><span>Bring back onto the canvas</span>
              </button>
            </Section>
          )}

          {(project.tooSmall.length > 0 || bigParts.length > 0) && (
            <Section title="Needs attention">
              {project.tooSmall.length > 0 && (
                <>
                  <p className="small">Too small to crochet in {project.yarnName}:</p>
                  <ul className="attention-list">
                    {project.tooSmall.map((p) => {
                      const l = project.limitsFor(p)
                      return (
                        <li key={p.id}>
                          <button type="button" onClick={() => project.setSelectedId(p.id)}>
                            <span className="dot" style={{ background: p.color }} />
                            <span className="grow">{p.name}</span>
                            {l && <span className="muted small">min {smallest(l)}</span>}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                  <button type="button" className="btn btn-soft btn-block"
                    onClick={() => project.enlargeToMinimum(project.tooSmall.map((p) => p.id))}>
                    <Maximize2 size={16} aria-hidden="true" /><span>Enlarge all to their minimum</span>
                  </button>
                  <p className="muted small">Or pick a part to embroider it or give it a thinner yarn.</p>
                </>
              )}
              {bigParts.map(({ part, warning }) => (
                <p key={part.id} className="note-warn small"><strong>{part.name}:</strong> {warning}</p>
              ))}
            </Section>
          )}

          <Section title="Yarn & gauge">
            <div className="yarn-summary">
              <span className="yarn-chip"><YarnIcon size={18} aria-hidden="true" /></span>
              <div>
                <strong>{project.yarn.ownGauge ? 'Your own gauge' : yarnLabel(project.yarn)}</strong>
                <p className="muted small">{hookLabel(project.yarn.hookMm)} hook</p>
                <p className="muted small tabular">{describeGauge(project.gauge)}</p>
              </div>
            </div>
            <button type="button" className="btn btn-soft btn-block" onClick={onYarn}>Change yarn &amp; hook</button>
          </Section>

          <Section title="Pattern">
            <button type="button" className="btn btn-primary btn-block" onClick={onMakePattern}
              disabled={project.loading || project.parts.length === 0}>
              <BookOpen size={18} aria-hidden="true" />
              <span>{project.loading ? 'Making pattern…' : project.results.length > 0 ? 'Update pattern' : 'Make the pattern'}</span>
            </button>
            {project.error && <p className="error small" role="alert">{project.error}</p>}
          </Section>

          <Section title="Shortcuts">
            <ul className="shortcuts small">
              <li><kbd>{shortcut('D')}</kbd> Duplicate</li>
              <li><kbd>Delete</kbd> Remove part</li>
              <li><kbd>{shortcut('Z')}</kbd> Undo · <kbd>{shortcut('Z', { shift: true })}</kbd> Redo</li>
              <li><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> Design · Pattern · Crochet</li>
              <li>Drag to move · square handle resizes · circle rotates (Shift for free)</li>
            </ul>
          </Section>

          <button type="button" className="btn btn-ghost btn-block start-over" onClick={onStartOver}>
            <RotateCcw size={16} aria-hidden="true" /> <span>Start a new project</span>
          </button>
        </div>
      </>
    )
  }

  const lock = aspectLock(p.type)
  const limits = project.limitsFor(p)
  const set = project.updateSelected
  return (
    <>
      {head('Part')}
      <div className="panel-scroll" key={p.id}>
        <div className="part-title">
          <span className="dot big" style={{ background: p.color }} />
          <label className="grow">
            <span className="sr-only">Name</span>
            <input value={p.name} onChange={(e) => set({ name: e.target.value })} aria-label="Part name" />
          </label>
        </div>
        {KINDS[p.kind] && <span className="tag">{KINDS[p.kind].label}</span>}

        <Section title="Size">
          <div className="field-row">
            <SizeField label={lock !== null ? 'Diameter' : 'Width'} value={p.width} limits={limits} axis="width"
              onCommit={(v) => project.setSize('width', v)} />
            {lock === null && (
              <SizeField label="Height" value={p.height} limits={limits} axis="height"
                onCommit={(v) => project.setSize('height', v)} />
            )}
          </div>
          <FinishedSize part={p} project={project} />
          <TooSmall part={p} project={project} />
          {project.checks.get(p.id)?.warnings.filter((w) => w.startsWith('This part needs')).map((w) => (
            <p key={w} className="note-warn small">{w}</p>
          ))}
          {!limits && KINDS[p.kind] && ['safetyEye', 'sleepyEye', 'stitchedNose'].includes(p.kind) && (
            <p className="muted small">Not crocheted, so any size works.</p>
          )}
        </Section>

        {limits && (
          <Section title="Yarn">
            <label className="field">
              <span>Made in</span>
              <select value={p.yarn?.weight ?? ''} onChange={(e) => project.setPartYarn(p.id,
                e.target.value ? project.yarnOfWeight(e.target.value as WeightId) : undefined)}>
                <option value="">The project yarn ({project.yarnName})</option>
                {WEIGHTS.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.short})</option>)}
              </select>
            </label>
            {p.yarn ? (
              <p className="muted small">
                {partYarnLabel(p.yarn)} on a {hookLabel(p.yarn.hookMm)} hook. It gets its own line in the materials list.
              </p>
            ) : (
              <p className="muted small">Small details are often made in a thinner yarn than the body.</p>
            )}
          </Section>
        )}

        <Section title="Position & depth">
          <div className="field-row">
            <NumberField label="Across" suffix="in" value={p.x} onChange={(v) => set({ x: v })} />
            <NumberField label="Down" suffix="in" value={p.y} onChange={(v) => set({ y: v })} />
          </div>
          <NumberField label={project.selectedHost ? 'Extra depth' : 'Depth'} suffix="in" value={p.depth}
            hint="How far in front of (+) or behind (−) the canvas it sits in 3D" onChange={(v) => set({ depth: v })} />
          {project.selectedHost && (
            <p className="muted small">In 3D this sits on {project.selectedHost.name}; extra depth moves it out (+) or in (−).</p>
          )}
        </Section>

        <Section title="Rotation">
          <label className="field">
            <span>Turn</span>
            <span className="slider-row">
              <input type="range" min={-180} max={180} step={1} value={p.rotation}
                onChange={(e) => set({ rotation: Number(e.target.value) })} aria-label="Turn" />
              <span className="field-input small-input">
                <input type="number" className="tabular" step={15} value={p.rotation}
                  onChange={(e) => { const v = Number(e.target.value); if (!Number.isNaN(v)) set({ rotation: v }) }} />
                <span className="suffix" aria-hidden="true">°</span>
              </span>
            </span>
          </label>
          <div className="field-row">
            <NumberField label="Tilt forward" suffix="°" step={15} value={p.tiltX ?? 0} hint="3D only; doesn't change the pattern"
              onChange={(v) => set({ tiltX: v })} />
            <NumberField label="Tilt sideways" suffix="°" step={15} value={p.tiltY ?? 0} hint="3D only; doesn't change the pattern"
              onChange={(v) => set({ tiltY: v })} />
          </div>
        </Section>

        <Section title="Color">
          <div className="swatches" role="group" aria-label="Quick colors">
            {SWATCHES.map((c) => (
              <button key={c} type="button" className={`swatch ${p.color.toLowerCase() === c ? 'on' : ''}`}
                style={{ background: c }} aria-label={`Color ${c}`} onClick={() => set({ color: c })} />
            ))}
            <label className="swatch swatch-custom" data-tip="Any color">
              <input type="color" value={p.color} onChange={(e) => set({ color: e.target.value })} aria-label="Pick any color" />
            </label>
          </div>
        </Section>

        {/* in the phone sheet, Duplicate, Mirror and Delete sit in the footer instead (always in reach) */}
        <div className="part-actions">
          {!sheet && (
            <>
              <IconButton icon={Copy} label="Duplicate" showLabel variant="soft" shortcut={shortcut('D')} tipSide="up"
                onClick={project.duplicateSelected} />
              <IconButton icon={FlipHorizontal2} label="Mirror" showLabel variant="soft" tipSide="up"
                onClick={project.mirrorSelected} data-tip="Copy to the other side" />
            </>
          )}
          <IconButton icon={ArrowUpToLine} label="To front" showLabel variant="soft" tipSide="up"
            onClick={project.bringToFront} data-tip="Draw it on top in 2D" />
          {p.kind === 'custom' && (
            <IconButton icon={PenLine} label="Edit shape" showLabel variant="soft"
              onClick={() => project.setEditing({ partId: p.id })} />
          )}
          {p.kind === 'custom' && p.profile && (
            <IconButton icon={Shapes} label="Save to My shapes" showLabel variant="soft" tipSide="up"
              onClick={() => onSaveShape(p)} data-tip="Reuse this shape in any design" />
          )}
          {!sheet && (
            <IconButton icon={Trash2} label="Delete" showLabel variant="danger" shortcut="Delete" tipSide="up"
              onClick={onDelete} />
          )}
        </div>
      </div>
      {sheet && (
        <div className="sheet-actions" role="toolbar" aria-label={`Actions for ${p.name}`}>
          <IconButton icon={Copy} label="Duplicate" showLabel variant="soft" onClick={project.duplicateSelected} />
          <IconButton icon={FlipHorizontal2} label="Mirror" showLabel variant="soft" onClick={project.mirrorSelected}
            aria-label="Mirror copy to the other side" />
          <IconButton icon={Trash2} label="Delete" showLabel variant="danger" onClick={onDelete} />
        </div>
      )}
    </>
  )
}
