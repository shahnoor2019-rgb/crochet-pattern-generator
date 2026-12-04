import { useState } from 'react'
import './App.css'

type ShapeType = 'circle' | 'sphere' | 'cylinder' | 'cone'

interface Part {
  id: number
  name: string
  type: ShapeType
  diameter: number
  height: number
}

interface PartPattern {
  name: string
  type: string
  totalRounds: number
  rounds: string[]
}

const API_URL = 'http://localhost:8080/api/generate'
const needsHeight = (type: ShapeType) => type === 'cylinder' || type === 'cone'

let nextId = 3

function App() {
  const [stitchesPerInch, setStitchesPerInch] = useState(4)
  const [rowsPerInch, setRowsPerInch] = useState(4)
  const [parts, setParts] = useState<Part[]>([
    { id: 1, name: 'Head', type: 'sphere', diameter: 3, height: 0 },
    { id: 2, name: 'Body', type: 'cylinder', diameter: 2.5, height: 3 },
  ])
  const [results, setResults] = useState<PartPattern[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function updatePart(id: number, changes: Partial<Part>) {
    setParts(parts.map((p) => (p.id === id ? { ...p, ...changes } : p)))
  }

  function addPart() {
    setParts([...parts, { id: nextId++, name: 'New part', type: 'circle', diameter: 2, height: 2 }])
  }

  function removePart(id: number) {
    setParts(parts.filter((p) => p.id !== id))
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
            diameter: p.diameter,
            height: needsHeight(p.type) ? p.height : null,
          })),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error ?? 'Something went wrong')
        setResults([])
      } else {
        setResults(data.parts)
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
        <h1>🧶 Crochet Pattern Generator</h1>
        <p>Build amigurumi by combining shapes. All sizes are in inches.</p>
      </header>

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
      </section>

      <section className="card">
        <h2>Parts</h2>
        {parts.map((part) => (
          <div className="part" key={part.id}>
            <input className="name" aria-label="Part name" value={part.name}
              onChange={(e) => updatePart(part.id, { name: e.target.value })} />
            <select aria-label="Shape" value={part.type}
              onChange={(e) => updatePart(part.id, { type: e.target.value as ShapeType })}>
              <option value="circle">Circle (flat)</option>
              <option value="sphere">Sphere</option>
              <option value="cylinder">Cylinder</option>
              <option value="cone">Cone</option>
            </select>
            <label>
              Diameter
              <input type="number" min="0.25" step="0.25" value={part.diameter}
                onChange={(e) => updatePart(part.id, { diameter: Number(e.target.value) })} />
            </label>
            {needsHeight(part.type) && (
              <label>
                Height
                <input type="number" min="0.25" step="0.25" value={part.height}
                  onChange={(e) => updatePart(part.id, { height: Number(e.target.value) })} />
              </label>
            )}
            <button className="remove" aria-label={`Remove ${part.name}`}
              onClick={() => removePart(part.id)}>✕</button>
          </div>
        ))}

        <div className="actions">
          <button className="secondary" onClick={addPart}>+ Add part</button>
          <button onClick={generate} disabled={loading || parts.length === 0}>
            {loading ? 'Generating…' : 'Generate pattern'}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {results.length > 0 && (
        <section className="results">
          {results.map((result, i) => (
            <article className="card" key={i}>
              <h3>
                {result.name}
                <span className="tag">{result.type} · {result.totalRounds} rounds</span>
              </h3>
              <ul>
                {result.rounds.map((line, j) => <li key={j}>{line}</li>)}
              </ul>
            </article>
          ))}
        </section>
      )}
    </main>
  )
}

export default App