import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { Builder } from './Builder'
import { ShapeGraphic } from './ShapeGraphic'
import { assemblyNotes, eyePlacementNotes } from './assembly'
import { CATEGORIES, KINDS, PRESETS } from './library'
import type { Category, Preset } from './library'
import { placeParts } from './surface'
import { useStoredState } from './useStoredState'
import { useHistory } from './useHistory'
import { mirrorPart } from './mirror'
import { TemplatePicker } from './TemplatePicker'
import { YarnHelper } from './YarnHelper'
import { AbbreviationList, MaterialsList, PrintView } from './PatternDocument'
import { abbreviationsFor, materialsFor } from './materials'
import { DEFAULT_YARN, describeGauge, designSize, estimateGauge, hookLabel } from './yarn'
import type { Gauge, YarnChoice } from './yarn'
import { partsOf } from './templates'
import type { Template } from './templates'
import type { GizmoMode, TextureQuality } from './Preview3D'
import { API_BASE } from './config'
import { profileInInches } from './customShape'
import { ProfileEditor } from './ProfileEditor'
import type { CustomShapeDraft } from './ProfileEditor'
import { aspectLock, withDefaults } from './types'
import type { BuilderPart, PartPattern } from './types'

// three.js is big, so the 3D preview loads separately after the page is up
const Preview3D = lazy(() => import('./Preview3D'))


// A simple bear to start with, made from library parts
const STARTER: BuilderPart[] = [
  { id: 1, name: 'Body', type: 'oval', kind: 'eggBody', x: 4, y: 5.75, width: 3, height: 3.5, rotation: 0, depth: 0, color: '#d9a184' },
  { id: 2, name: 'Head', type: 'sphere', kind: 'roundHead', x: 4, y: 2.5, width: 3, height: 3, rotation: 0, depth: 0, color: '#e8b59a' },
  { id: 3, name: 'Left ear', type: 'oval', kind: 'roundEar', x: 2.8, y: 1.2, width: 1, height: 0.85, rotation: -25, depth: 0, color: '#e8b59a' },
  { id: 4, name: 'Right ear', type: 'oval', kind: 'roundEar', x: 5.2, y: 1.2, width: 1, height: 0.85, rotation: 25, depth: 0, color: '#e8b59a' },
  { id: 5, name: 'Snout', type: 'circle', kind: 'snout', x: 4, y: 3.05, width: 1.25, height: 1.25, rotation: 0, depth: 0, color: '#f6e3d3' },
  { id: 6, name: 'Nose', type: 'oval', kind: 'nose', x: 4, y: 2.8, width: 0.5, height: 0.35, rotation: 0, depth: 0, color: '#3b2a24' },
  { id: 7, name: 'Left eye', type: 'circle', kind: 'safetyEye', x: 3.35, y: 2.25, width: 0.35, height: 0.35, rotation: 0, depth: 0, color: '#1d1714' },
  { id: 8, name: 'Right eye', type: 'circle', kind: 'safetyEye', x: 4.65, y: 2.25, width: 0.35, height: 0.35, rotation: 0, depth: 0, color: '#1d1714' },
]

const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'

const nextIdFor = (parts: BuilderPart[]) => parts.reduce((max, p) => Math.max(max, p.id), 0) + 1
const progressKey = (result: PartPattern, index: number) => `${index}-${result.name}`

// True when the user is typing somewhere, so shortcuts should stay out of the way
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function App() {
  // Saved in the browser (survive a refresh)
  const [projectSize, setProjectSize] = useStoredState('crochet.v2.size', 8)
  // The yarn and hook give an estimated gauge; "Advanced" lets you enter your own instead
  const [yarn, setYarn] = useStoredState<YarnChoice>('crochet.v2.yarn', DEFAULT_YARN,
    (saved) => ({ ...DEFAULT_YARN, ...(saved as Partial<YarnChoice>) }))
  const [stitchesPerInch, setStitchesPerInch] = useStoredState('crochet.v2.spi', 4)
  const [rowsPerInch, setRowsPerInch] = useStoredState('crochet.v2.rpi', 4)
  const ownGauge: Gauge = { stitchesPerInch, rowsPerInch }
  const gauge: Gauge = useMemo(() => (yarn.ownGauge ? { stitchesPerInch, rowsPerInch } : estimateGauge(yarn)),
    [yarn, stitchesPerInch, rowsPerInch])
  const [parts, setStoredParts] = useStoredState<BuilderPart[]>('crochet.v2.parts', STARTER, withDefaults)

  // Every change to the parts goes through the undo history. A drag in 2D or 3D is one step:
  // while it lasts, its updates share a key so they merge.
  const history = useHistory(parts, setStoredParts)
  const setParts = history.set
  const gesture = useRef<string | null>(null)
  const gestures = useRef(0)
  const onGesture = (phase: 'start' | 'end') => {
    gesture.current = phase === 'start' ? `gesture-${++gestures.current}` : null
  }
  const setPartsByGesture = (next: BuilderPart[]) => setParts(next, gesture.current ?? undefined)
  const editPart = (id: number, changes: Partial<BuilderPart>) =>
    setPartsByGesture(parts.map((p) => (p.id === id ? { ...p, ...changes } : p)))
  const [results, setResults] = useStoredState<PartPattern[]>('crochet.v2.results', [])
  // The gauge the generated pattern's stitches were worked out for
  const [patternGauge, setPatternGauge] = useStoredState<Gauge | null>('crochet.v2.patternGauge', null)
  const [notes, setNotes] = useStoredState<string[]>('crochet.v2.notes', [])
  const [progress, setProgress] = useStoredState<Record<string, number>>('crochet.v2.progress', {})

  // Not saved
  const [category, setCategory] = useState<Category>('basic')
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate')
  const [snapToSurface, setSnapToSurface] = useState(true)
  // The custom shape editor: which part it's editing (null = a new shape), or closed
  const [editing, setEditing] = useState<{ partId: number | null } | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [patternName, setPatternName] = useStoredState('crochet.v2.patternName', 'My amigurumi')
  // Lighter yarn textures for phones and older laptops
  const [textureQuality, setTextureQuality] = useStoredState<TextureQuality>('crochet.v2.textureQuality',
    window.matchMedia?.('(pointer: coarse)').matches ? 'low' : 'high')

  const canvasSize = Math.max(2, projectSize)
  const selected = parts.find((p) => p.id === selectedId) ?? null
  const selectedLock = selected ? aspectLock(selected.type) : null
  const hostId = useMemo(
    () => (selected ? placeParts(parts, canvasSize).get(selected.id)?.hostId ?? null : null),
    [parts, canvasSize, selected])
  const selectedHost = parts.find((p) => p.id === hostId) ?? null

  // The materials list and abbreviations at the top of the generated pattern
  const materials = useMemo(() => materialsFor(parts, gauge, yarn), [parts, gauge, yarn])
  const abbreviations = useMemo(() => abbreviationsFor(results), [results])
  const workedAt = patternGauge ?? gauge
  const patternSummary = [
    `Finished size: about ${Math.round(designSize(parts).height * 2) / 2}" tall`,
    `Gauge: ${describeGauge(workedAt)} (${workedAt.stitchesPerInch * 4} sc = 4"), worked tightly on a ${hookLabel(yarn.hookMm)} hook ` +
      'so the stuffing doesn\'t show',
  ]

  const totalRounds = results.reduce((sum, r) => sum + r.rounds.length, 0)
  const totalDone = results.reduce(
    (sum, r, i) => sum + Math.min(progress[progressKey(r, i)] ?? 0, r.rounds.length), 0)
  const finished = totalRounds > 0 && totalDone === totalRounds

  function addPart(preset: Preset) {
    // Basic shapes are numbered from 1 ("Sphere 1"); named parts only from the second ("Ear 2")
    const count = parts.filter((p) => p.kind === preset.kind).length
    const name = preset.category === 'basic' ? `${preset.name} ${count + 1}`
      : count === 0 ? preset.name : `${preset.name} ${count + 1}`
    const part: BuilderPart = {
      id: nextIdFor(parts),
      name,
      type: preset.type,
      kind: preset.kind,
      x: canvasSize / 2,
      y: canvasSize / 2,
      width: preset.width,
      height: preset.height,
      rotation: 0,
      depth: 0,
      color: preset.color,
    }
    setParts([...parts, part])
    setSelectedId(part.id)
  }

  function updateSelected(changes: Partial<BuilderPart>) {
    if (!selected) return
    // typing in one field merges into one undo step
    setParts(parts.map((p) => (p.id === selected.id ? { ...p, ...changes } : p)),
      `${selected.id}:${Object.keys(changes).sort().join(',')}`)
  }

  function setSize(dimension: 'width' | 'height', value: number) {
    if (!selected || Number.isNaN(value)) return
    const lock = aspectLock(selected.type)
    if (lock !== null) updateSelected({ width: value, height: value * lock })
    else updateSelected(dimension === 'width' ? { width: value } : { height: value })
  }

  function deleteSelected() {
    setParts(parts.filter((p) => p.id !== selectedId))
    setSelectedId(null)
  }

  function addCopy(copy: Omit<BuilderPart, 'id'>) {
    const part = { ...copy, id: nextIdFor(parts) }
    setParts([...parts, part])
    setSelectedId(part.id)
  }

  function duplicateSelected() {
    if (!selected) return
    // Offset by half an inch so the copy is visible; go the other way near the edge
    const shift = (v: number) => (v + 0.5 <= canvasSize ? v + 0.5 : v - 0.5)
    addCopy({ ...selected, name: `${selected.name} copy`, x: shift(selected.x), y: shift(selected.y) })
  }

  function mirrorSelected() {
    if (!selected) return
    addCopy(mirrorPart(selected, canvasSize)) // flipped across the vertical center line
  }

  // Keyboard shortcuts: Cmd/Ctrl+D duplicates, Delete/Backspace deletes (not while typing)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isTyping(e.target) || editing) return
      // Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z (or Ctrl+Y) redo
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) history.redo()
        else history.undo()
        return
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        history.redo()
        return
      }
      if (!selected) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault() // stop the browser's "bookmark this page"
        if (!e.repeat) duplicateSelected()
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelected()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  function saveCustomShape(draft: CustomShapeDraft) {
    const partId = editing?.partId ?? null
    if (partId === null) {
      const part: BuilderPart = {
        id: nextIdFor(parts),
        type: 'oval', // sized and dragged like an oval: width and height set separately
        kind: 'custom',
        x: canvasSize / 2,
        y: canvasSize / 2,
        rotation: 0,
        depth: 0,
        ...draft,
      }
      setParts([...parts, part])
      setSelectedId(part.id)
    } else {
      setParts(parts.map((p) => (p.id === partId ? { ...p, ...draft } : p)))
    }
    setEditing(null)
  }

  const editingPart = editing?.partId != null ? parts.find((p) => p.id === editing.partId) : undefined
  const editorInitial: CustomShapeDraft | null = editingPart?.profile
    ? { name: editingPart.name, width: editingPart.width, height: editingPart.height,
        color: editingPart.color, profile: editingPart.profile }
    : null

  function bringToFront() {
    if (!selected) return
    setParts([...parts.filter((p) => p.id !== selected.id), selected])
  }

  function startOver() {
    if (!window.confirm('Start a new project? This clears your canvas, pattern, and progress.')) return
    setParts([]) // a blank canvas (Undo brings the old parts back)
    setResults([])
    setPatternGauge(null)
    setNotes([])
    setProgress({})
    setSelectedId(null)
    setError('')
  }

  // Load a template (or a blank canvas) in place of the current design. Undo brings it back.
  function startFrom(template: Template | null) {
    if (parts.length > 0 && !window.confirm('Replace your current design?')) return
    setParts(template ? partsOf(template) : [])
    // your yarn and gauge stay as they are: the template's parts are its finished size in inches
    if (template) setProjectSize(template.projectSize)
    setResults([])
    setPatternGauge(null)
    setNotes([])
    setProgress({})
    setSelectedId(null)
    setError('')
  }

  function setDone(key: string, value: number, total: number) {
    setProgress({ ...progress, [key]: Math.max(0, Math.min(total, value)) })
  }

  async function generate() {
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gauge,
          parts: parts.map((p) => ({
            name: p.name,
            type: p.type,
            kind: p.kind,
            profile: p.kind === 'custom' ? profileInInches(p) : undefined,
            diameter: p.width,
            height: p.height,
          })),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error ?? 'Something went wrong')
      } else {
        // Safety eyes and embroidered eyes start with where they go on the face
        const patterns: PartPattern[] = data.parts
        const placed = eyePlacementNotes(parts, patterns)
        setResults(patterns.map((r, i) => {
          const note = placed.get(parts[i]?.id)
          return note ? { ...r, rounds: [note, ...r.rounds] } : r
        }))
        setNotes(assemblyNotes(parts, patterns))
        setPatternGauge(gauge)
      }
    } catch {
      setError('Could not reach the server. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="app">
      <header>
        <h1>🧶 Crochet Pattern Builder</h1>
        <p>Arrange shapes to design your amigurumi, then generate the whole pattern.</p>
      </header>

      <div className="layout">
        <section className="card">
          <div className="canvas-toolbar">
            <label>
              Project size (inches)
              <input type="number" min="2" max="48" step="1" value={projectSize}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (v > 0 && v <= 48) setProjectSize(v)
                }} />
            </label>
            <span className="hint">
              Drag to move · square = resize · circle = rotate (Shift for free) ·
              {' '}<kbd>{MOD_KEY}</kbd>+<kbd>D</kbd> duplicate · <kbd>Delete</kbd> remove ·
              {' '}<kbd>{MOD_KEY}</kbd>+<kbd>Z</kbd> undo
            </span>
            <span className="undo-redo">
              <button className="secondary" onClick={history.undo} disabled={!history.canUndo}
                title={`Undo (${MOD_KEY}+Z)`}>↶ Undo</button>
              <button className="secondary" onClick={history.redo} disabled={!history.canRedo}
                title={`Redo (${MOD_KEY}+Shift+Z)`}>↷ Redo</button>
              <button className="secondary" onClick={startOver}>Start over</button>
            </span>
          </div>
          <div className="views">
            <figure>
              <figcaption>2D editor</figcaption>
              <Builder parts={parts} onChange={setPartsByGesture} onGesture={onGesture} selectedId={selectedId}
                onSelect={setSelectedId} size={canvasSize} />
            </figure>
            <figure>
              <figcaption className="view3d-bar">
                <span>3D <span className="muted">· drag to spin, scroll to zoom</span></span>
                <span className="segmented" role="group" aria-label="Gizmo">
                  <button className={gizmoMode === 'translate' ? 'on' : ''} aria-pressed={gizmoMode === 'translate'}
                    onClick={() => setGizmoMode('translate')}>Move</button>
                  <button className={gizmoMode === 'rotate' ? 'on' : ''} aria-pressed={gizmoMode === 'rotate'}
                    onClick={() => setGizmoMode('rotate')}>Rotate</button>
                </span>
                <label className="check">
                  <input type="checkbox" checked={snapToSurface} onChange={(e) => setSnapToSurface(e.target.checked)} />
                  Snap to surface
                </label>
                <span className="segmented" role="group" aria-label="Texture quality" title="Texture quality: Low runs smoother on phones and older laptops">
                  <button className={textureQuality === 'low' ? 'on' : ''} aria-pressed={textureQuality === 'low'}
                    onClick={() => setTextureQuality('low')}>Low</button>
                  <button className={textureQuality === 'high' ? 'on' : ''} aria-pressed={textureQuality === 'high'}
                    onClick={() => setTextureQuality('high')}>High</button>
                </span>
              </figcaption>
              <div className="preview3d-wrap">
                <Suspense fallback={<p className="muted preview3d-loading">Loading 3D preview…</p>}>
                  <Preview3D parts={parts} selectedId={selectedId} onSelect={setSelectedId}
                    size={canvasSize} stitchesPerInch={gauge.stitchesPerInch} rowsPerInch={gauge.rowsPerInch}
                    mode={gizmoMode} snap={snapToSurface} onEdit={editPart} onGesture={onGesture}
                    fiber={yarn.fiber} quality={textureQuality} />
                </Suspense>
              </div>
            </figure>
          </div>
        </section>

        <aside>
          <section className="card">
            <h2>Start from a template</h2>
            <TemplatePicker onPick={startFrom} />
          </section>

          <section className="card">
            <h2>Add a part</h2>
            <label className="category">
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
            <button className="secondary full draw-custom" onClick={() => setEditing({ partId: null })}>
              ✏️ Draw a custom shape
            </button>
            <div className="palette">
              {PRESETS.filter((preset) => preset.category === category).map((preset) => {
                const k = 0.8 / Math.max(preset.width, preset.height)
                return (
                  <button key={preset.id} className="shape-button" onClick={() => addPart(preset)}>
                    <svg viewBox="0 0 1 1" width="44" height="44" aria-hidden="true">
                      <ShapeGraphic type={preset.type} look={KINDS[preset.kind].look} cx={0.5} cy={0.5}
                        width={preset.width * k} height={preset.height * k}
                        color={preset.color} stroke={0.03} />
                    </svg>
                    <span>{preset.label}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="card">
            <h2>Selected part</h2>
            {selected ? (
              <>
                {KINDS[selected.kind] && selected.kind !== selected.type && (
                  <p className="muted tip">{KINDS[selected.kind].label}</p>
                )}
                <label>
                  Name
                  <input value={selected.name}
                    onChange={(e) => updateSelected({ name: e.target.value })} />
                </label>
                <div className="row">
                  <label>
                    {selectedLock !== null ? 'Diameter' : 'Width'}
                    <input type="number" min="0.25" step="0.25" value={selected.width}
                      onChange={(e) => setSize('width', Number(e.target.value))} />
                  </label>
                  {selectedLock === null && (
                    <label>
                      Height
                      <input type="number" min="0.25" step="0.25" value={selected.height}
                        onChange={(e) => setSize('height', Number(e.target.value))} />
                    </label>
                  )}
                  <label>
                    Rotation (°)
                    <input type="number" step="15" value={selected.rotation}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        if (!Number.isNaN(v)) updateSelected({ rotation: v })
                      }} />
                  </label>
                  <label title="How far in front of (+) or behind (−) the canvas the part sits, for the 3D preview">
                    {selectedHost ? 'Extra depth (in)' : 'Depth (in, + front)'}
                    <input type="number" step="0.25" value={selected.depth}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        if (!Number.isNaN(v)) updateSelected({ depth: v })
                      }} />
                  </label>
                  <label title="Tip it forward (+) or back (−) in 3D; doesn't change the pattern">
                    Tilt fwd/back (°)
                    <input type="number" step="15" value={selected.tiltX ?? 0}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        if (!Number.isNaN(v)) updateSelected({ tiltX: v })
                      }} />
                  </label>
                  <label title="Turn it to the side in 3D; doesn't change the pattern">
                    Tilt sideways (°)
                    <input type="number" step="15" value={selected.tiltY ?? 0}
                      onChange={(e) => {
                        const v = Number(e.target.value)
                        if (!Number.isNaN(v)) updateSelected({ tiltY: v })
                      }} />
                  </label>
                  <label>
                    Color
                    <input type="color" value={selected.color}
                      onChange={(e) => updateSelected({ color: e.target.value })} />
                  </label>
                </div>
                {selectedHost && (
                  <p className="muted tip">
                    In 3D this sits on the surface of {selectedHost.name}. Extra depth moves it further out (+) or in (−).
                  </p>
                )}
                <div className="actions">
                  <button className="secondary" onClick={duplicateSelected}
                    title={`Duplicate (${MOD_KEY}+D)`}>Duplicate</button>
                  <button className="secondary" onClick={mirrorSelected}
                    title="Copy to the opposite side of the canvas">Mirror copy</button>
                  {selected.kind === 'custom' && (
                    <button className="secondary" onClick={() => setEditing({ partId: selected.id })}>Edit shape</button>
                  )}
                  <button className="secondary" onClick={bringToFront}>Bring to front</button>
                  <button className="danger" onClick={deleteSelected}>Delete</button>
                </div>
              </>
            ) : (
              <p className="muted">Click a part on the canvas to edit it.</p>
            )}
          </section>

          <section className="card">
            <h2>Yarn &amp; hook</h2>
            <YarnHelper yarn={yarn} onYarn={setYarn} ownGauge={ownGauge}
              onOwnGauge={(g) => { setStitchesPerInch(g.stitchesPerInch); setRowsPerInch(g.rowsPerInch) }}
              gauge={gauge} parts={parts} patternGauge={results.length > 0 ? patternGauge : null}
              onKeepSize={generate} busy={loading} />
            <button className="full" onClick={generate} disabled={loading || parts.length === 0}>
              {loading ? 'Generating…' : 'Generate full pattern'}
            </button>
            {error && <p className="error">{error}</p>}
          </section>
        </aside>
      </div>

      {results.length > 0 && (
        <section className="results">
          <article className="card">
            <div className="card-head">
              <h2>Materials</h2>
              <button onClick={() => setPrinting(true)}>🖨️ Print / Save as PDF</button>
            </div>
            <MaterialsList materials={materials} />
          </article>

          <article className="card">
            <h2>Abbreviations</h2>
            <AbbreviationList abbreviations={abbreviations} />
          </article>

          <article className="card">
            <h2>Progress</h2>
            <div className="progress">
              <div className="progress-bar" style={{ width: `${(totalDone / totalRounds) * 100}%` }} />
            </div>
            <div className="counter">
              <span className={finished ? 'finished' : ''}>
                {finished ? '🎉 Finished! Time to stuff and sew.' : `${totalDone} of ${totalRounds} rounds done`}
              </span>
              <button className="secondary" onClick={() => setProgress({})}>Reset progress</button>
            </div>
          </article>

          <article className="card">
            <h2>Assembly</h2>
            {notes.length > 0 ? (
              <>
                <p className="muted tip">
                  Count rounds from the magic ring. "Center front" is the middle of the side facing you,
                  so keep the start of each round at the back; left and right are as you look at the piece.
                </p>
                <ol>{notes.map((note, i) => <li key={i}>{note}</li>)}</ol>
              </>
            ) : (
              <p className="muted">No parts are touching. Drag them together on the canvas to get assembly steps.</p>
            )}
          </article>

          {results.map((result, i) => {
            const key = progressKey(result, i)
            const total = result.rounds.length
            const done = Math.min(progress[key] ?? 0, total)
            return (
              <article className="card" key={key}>
                <h3>
                  <span className="dot" style={{ background: parts[i]?.color }} />
                  {result.name}
                  <span className="tag">{result.type} · {total} rounds</span>
                </h3>
                <div className="progress">
                  <div className="progress-bar" style={{ width: `${(done / total) * 100}%` }} />
                </div>
                <div className="counter">
                  <button className="secondary" aria-label="Undo one round"
                    onClick={() => setDone(key, done - 1, total)}>−</button>
                  <span>{done === total ? '✓ Done' : `${done} / ${total} done`}</span>
                  <button onClick={() => setDone(key, done + 1, total)} disabled={done === total}>
                    + Round done
                  </button>
                </div>
                {result.warnings?.map((warning) => <p key={warning} className="warning">⚠️ {warning}</p>)}
                <ul className="rounds">
                  {result.rounds.map((line, j) => (
                    <li
                      key={j}
                      className={j < done ? 'done' : j === done ? 'current' : ''}
                      role="button"
                      tabIndex={0}
                      onClick={() => setDone(key, j < done ? j : j + 1, total)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setDone(key, j < done ? j : j + 1, total)
                      }}
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              </article>
            )
          })}
        </section>
      )}
      {editing && (
        <ProfileEditor initial={editorInitial} stitchesPerInch={gauge.stitchesPerInch} rowsPerInch={gauge.rowsPerInch}
          onSave={saveCustomShape} onCancel={() => setEditing(null)} />
      )}
      {printing && results.length > 0 && (
        <PrintView title={patternName} onTitle={setPatternName} summary={patternSummary} materials={materials}
          abbreviations={abbreviations} parts={parts} results={results} notes={notes} onClose={() => setPrinting(false)} />
      )}
    </main>
  )
}

export default App