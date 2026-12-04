import type { ReactNode } from 'react'
import { ArrowUpToLine, BookOpen, Copy, FlipHorizontal2, PanelRightClose, PenLine, RotateCcw, Trash2, X } from 'lucide-react'
import { KINDS } from '../library'
import { aspectLock } from '../types'
import type { Project } from '../useProject'
import { describeGauge, designSize, hookLabel, yarnLabel } from '../yarn'
import { IconButton } from './IconButton'
import { shortcut } from './keys'
import { YarnIcon } from './YarnIcon'

// Colors one click away: the pastels, the template yarn colors, black and white
const SWATCHES = ['#f4a6b8', '#c9b8f0', '#b8e6d2', '#fce7a8', '#b8d8f0', '#ffcfb0',
  '#b98a5e', '#d6a46a', '#f1dcc0', '#9e9a94', '#f6d84c', '#f0922b', '#1d1714', '#ffffff']

interface Props {
  project: Project
  onCollapse: () => void
  sheet: boolean
  onYarn: () => void
  onMakePattern: () => void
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="section" open>
      <summary>{title}</summary>
      <div className="section-body">{children}</div>
    </details>
  )
}

export function Inspector({ project, onCollapse, sheet, onYarn, onMakePattern }: Props) {
  const p = project.selected
  const head = (title: string) => (
    <header className="panel-head">
      <h2>{title}</h2>
      <IconButton icon={sheet ? X : PanelRightClose} label={sheet ? 'Close' : 'Hide inspector'} onClick={onCollapse} />
    </header>
  )

  if (!p) {
    const size = designSize(project.parts)
    return (
      <>
        {head('Project')}
        <div className="panel-scroll">
          <Section title="Canvas">
            <NumberField label="Project size" suffix="in" step={1} min={2} value={project.projectSize}
              hint="How big the drawing area is"
              onChange={(v) => { if (v >= 2 && v <= 48) project.setProjectSize(v) }} />
            {project.parts.length > 0 && (
              <p className="muted small">Your design: about {Math.round(size.height * 2) / 2}" tall × {Math.round(size.width * 2) / 2}" wide</p>
            )}
          </Section>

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

          <button type="button" className="btn btn-ghost btn-block start-over" onClick={() => project.startOver()}>
            <RotateCcw size={16} aria-hidden="true" /> <span>Start a new project</span>
          </button>
        </div>
      </>
    )
  }

  const lock = aspectLock(p.type)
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
            <NumberField label={lock !== null ? 'Diameter' : 'Width'} suffix="in" min={0.25} value={p.width}
              onChange={(v) => project.setSize('width', v)} />
            {lock === null && (
              <NumberField label="Height" suffix="in" min={0.25} value={p.height} onChange={(v) => project.setSize('height', v)} />
            )}
          </div>
        </Section>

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

        <div className="part-actions">
          <IconButton icon={Copy} label="Duplicate" showLabel variant="soft" shortcut={shortcut('D')} tipSide="up"
            onClick={project.duplicateSelected} />
          <IconButton icon={FlipHorizontal2} label="Mirror" showLabel variant="soft" tipSide="up"
            onClick={project.mirrorSelected} data-tip="Copy to the other side" />
          <IconButton icon={ArrowUpToLine} label="To front" showLabel variant="soft" tipSide="up"
            onClick={project.bringToFront} data-tip="Draw it on top in 2D" />
          {p.kind === 'custom' && (
            <IconButton icon={PenLine} label="Edit shape" showLabel variant="soft"
              onClick={() => project.setEditing({ partId: p.id })} />
          )}
          <IconButton icon={Trash2} label="Delete" showLabel variant="danger" shortcut="Delete" tipSide="up"
            onClick={project.deleteSelected} />
        </div>
      </div>
    </>
  )
}
