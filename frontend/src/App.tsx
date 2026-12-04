import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import './App.css'
import { Builder } from './Builder'
import { ShapeGraphic } from './ShapeGraphic'
import { assemblyNotes } from './assembly'
import { placeParts } from './surface'
import { useStoredState } from './useStoredState'
import { aspectLock, needsHeight, withDefaults } from './types'
import type { BuilderPart, PartPattern, ShapeType } from './types'

// three.js is big, so the 3D preview loads separately after the page is up
const Preview3D = lazy(() => import('./Preview3D'))

const API_URL = 'http://localhost:8080/api/generate'

interface ShapeOption {
  type: ShapeType
  label: string
  width: number
  height: number
  color: string
}

const SHAPES: ShapeOption[] = [
  { type: 'sphere', label: 'Sphere', width: 2, height: 2, color: '#e8b59a' },
  { type: 'oval', label: 'Oval', width: 1.5, height: 2.5, color: '#d9a184' },
  { type: 'halfSphere', label: 'Half sphere', width: 2, height: 1, color: '#c9a7d6' },
  { type: 'cylinder', label: 'Cylinder', width: 1.5, height: 2, color: '#9cc5a1' },
  { type: 'cone', label: 'Cone', width: 1, height: 1.5, color: '#f2d27c' },
  { type: 'circle', label: 'Flat circle', width: 1.5, height: 1.5, color: '#a9bfe0' },
  { type: 'rectangle', label: 'Rectangle', width: 2, height: 1.5, color: '#f0a8a0' },
]

// A simple bear to start with
const STARTER: BuilderPart[] = [
  { id: 1, name: 'Body', type: 'oval', x: 4, y: 5.75, width: 3, height: 3.5, rotation: 0, depth: 0, color: '#d9a184' },
  { id: 2, name: 'Head', type: 'sphere', x: 4, y: 2.5, width: 3, height: 3, rotation: 0, depth: 0, color: '#e8b59a' },
  { id: 3, name: 'Left ear', type: 'cone', x: 2.9, y: 1.1, width: 1, height: 1, rotation: -20, depth: 0, color: '#e8b59a' },
  { id: 4, name: 'Right ear', type: 'cone', x: 5.1, y: 1.1, width: 1, height: 1, rotation: 20, depth: 0, color: '#e8b59a' },
]

const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'

const nextIdFor = (parts: BuilderPart[]) => parts.reduce((max, p) => Math.max(max, p.id), 0) + 1
const progressKey = (result: PartPattern, index: number) => `${index}-${result.name}`

// "Left ear" -> "Right ear" (and back); names without a side get "(mirrored)"
function mirroredName(name: string) {
  const swaps: Record<string, string> = { Left: 'Right', Right: 'Left', left: 'right', right: 'left', LEFT: 'RIGHT', RIGHT: 'LEFT' }
  return /\b(left|right)\b/i.test(name)
    ? name.replace(/\b(left|right)\b/gi, (side) => swaps[side] ?? side)
    : `${name} (mirrored)`
}

// True when the user is typing somewhere, so shortcuts should stay out of the way
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function App() {
  // Saved in the browser (survive a refresh)
  const [projectSize, setProjectSize] = useStoredState('crochet.v2.size', 8)
  const [stitchesPerInch, setStitchesPerInch] = useStoredState('crochet.v2.spi', 4)
  const [rowsPerInch, setRowsPerInch] = useStoredState('crochet.v2.rpi', 4)
  const [parts, setParts] = useStoredState<BuilderPart[]>('crochet.v2.parts', STARTER, withDefaults)
  const [results, setResults] = useStoredState<PartPattern[]>('crochet.v2.results', [])
  const [notes, setNotes] = useStoredState<string[]>('crochet.v2.notes', [])
  const [progress, setProgress] = useStoredState<Record<string, number>>('crochet.v2.progress', {})

  // Not saved
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const canvasSize = Math.max(2, projectSize)
  const selected = parts.find((p) => p.id === selectedId) ?? null
  const selectedLock = selected ? aspectLock(selected.type) : null
  const hostId = useMemo(
    () => (selected ? placeParts(parts, canvasSize).get(selected.id)?.hostId ?? null : null),
    [parts, canvasSize, selected])
  const selectedHost = parts.find((p) => p.id === hostId) ?? null

  const totalRounds = results.reduce((sum, r) => sum + r.rounds.length, 0)
  const totalDone = results.reduce(
    (sum, r, i) => sum + Math.min(progress[progressKey(r, i)] ?? 0, r.rounds.length), 0)
  const finished = totalRounds > 0 && totalDone === totalRounds

  function addShape(shape: ShapeOption) {
    const count = parts.filter((p) => p.type === shape.type).length
    const part: BuilderPart = {
      id: nextIdFor(parts),
      name: `${shape.label} ${count + 1}`,
      type: shape.type,
      x: canvasSize / 2,
      y: canvasSize / 2,
      width: shape.width,
      height: shape.height,
      rotation: 0,
      depth: 0,
      color: shape.color,
    }
    setParts([...parts, part])
    setSelectedId(part.id)
  }

  function updateSelected(changes: Partial<BuilderPart>) {
    if (!selected) return
    setParts(parts.map((p) => (p.id === selected.id ? { ...p, ...changes } : p)))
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
    addCopy({
      ...selected,
      name: mirroredName(selected.name),
      x: canvasSize - selected.x, // flip across the vertical center line
      rotation: selected.rotation === 0 ? 0 : -selected.rotation,
    })
  }

  // Keyboard shortcuts: Cmd/Ctrl+D duplicates, Delete/Backspace deletes (not while typing)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!selected || isTyping(e.target)) return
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

  function bringToFront() {
    if (!selected) return
    setParts([...parts.filter((p) => p.id !== selected.id), selected])
  }

  function startOver() {
    if (!window.confirm('Start a new project? This clears your canvas, pattern, and progress.')) return
    setParts(STARTER)
    setResults([])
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
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gauge: { stitchesPerInch, rowsPerInch },
          parts: parts.map((p) => ({
            name: p.name,
            type: p.type,
            diameter: p.width,
            height: needsHeight(p.type) ? p.height : null,
          })),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error ?? 'Something went wrong')
      } else {
        setResults(data.parts)
        setNotes(assemblyNotes(parts, data.parts))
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
              {' '}<kbd>{MOD_KEY}</kbd>+<kbd>D</kbd> duplicate · <kbd>Delete</kbd> remove
            </span>
            <button className="secondary" onClick={startOver}>Start over</button>
          </div>
          <div className="views">
            <figure>
              <figcaption>2D editor</figcaption>
              <Builder parts={parts} onChange={setParts} selectedId={selectedId}
                onSelect={setSelectedId} size={canvasSize} />
            </figure>
            <figure>
              <figcaption>3D preview <span className="muted">· drag to spin, scroll to zoom</span></figcaption>
              <div className="preview3d-wrap">
                <Suspense fallback={<p className="muted preview3d-loading">Loading 3D preview…</p>}>
                  <Preview3D parts={parts} selectedId={selectedId} onSelect={setSelectedId}
                    size={canvasSize} stitchesPerInch={stitchesPerInch} rowsPerInch={rowsPerInch} />
                </Suspense>
              </div>
            </figure>
          </div>
        </section>

        <aside>
          <section className="card">
            <h2>Add a shape</h2>
            <div className="palette">
              {SHAPES.map((shape) => {
                const k = 0.8 / Math.max(shape.width, shape.height)
                return (
                  <button key={shape.type} className="shape-button" onClick={() => addShape(shape)}>
                    <svg viewBox="0 0 1 1" width="44" height="44" aria-hidden="true">
                      <ShapeGraphic type={shape.type} cx={0.5} cy={0.5}
                        width={shape.width * k} height={shape.height * k}
                        color={shape.color} stroke={0.03} />
                    </svg>
                    <span>{shape.label}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="card">
            <h2>Selected part</h2>
            {selected ? (
              <>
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
                  <button className="secondary" onClick={bringToFront}>Bring to front</button>
                  <button className="danger" onClick={deleteSelected}>Delete</button>
                </div>
              </>
            ) : (
              <p className="muted">Click a part on the canvas to edit it.</p>
            )}
          </section>

          <section className="card">
            <h2>Your gauge</h2>
            <div className="row">
              <label>
                Stitches per inch
                <input type="number" min="0.5" step="0.5" value={stitchesPerInch}
                  onChange={(e) => setStitchesPerInch(Number(e.target.value))} />
              </label>
              <label>
                Rows per inch
                <input type="number" min="0.5" step="0.5" value={rowsPerInch}
                  onChange={(e) => setRowsPerInch(Number(e.target.value))} />
              </label>
            </div>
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
    </main>
  )
}

export default App