import { useEffect } from 'react'
import type { Abbreviation, Materials } from './materials'
import type { BuilderPart, PartPattern } from './types'

// The generated pattern laid out like a published one: Materials, Abbreviations, each part's
// rounds, then Assembly. Shown on screen in the results, and as a clean page for printing.

export function MaterialsList({ materials }: { materials: Materials }) {
  return (
    <div className="materials">
      <h4>Yarn</h4>
      <ul>
        {materials.yarn.map((y) => (
          <li key={y.color}><span className="dot" style={{ background: y.color }} /> {y.text}</li>
        ))}
      </ul>
      <h4>Hook</h4>
      <ul><li>{materials.hook}</li></ul>
      {materials.safetyEyes.length > 0 && (
        <>
          <h4>Safety eyes</h4>
          <ul>{materials.safetyEyes.map((e) => <li key={e}>{e}</li>)}</ul>
        </>
      )}
      {materials.stuffing && (
        <>
          <h4>Stuffing</h4>
          <ul><li>{materials.stuffing}</li></ul>
        </>
      )}
      <h4>Notions</h4>
      <ul>{materials.notions.map((n) => <li key={n}>{n}</li>)}</ul>
      {materials.optional.length > 0 && (
        <>
          <h4>Optional</h4>
          <ul>{materials.optional.map((n) => <li key={n}>{n}</li>)}</ul>
        </>
      )}
    </div>
  )
}

export function AbbreviationList({ abbreviations }: { abbreviations: Abbreviation[] }) {
  return (
    <dl className="abbreviations">
      {abbreviations.map((a) => (
        <div key={a.short}><dt>{a.short}</dt><dd>{a.meaning}</dd></div>
      ))}
    </dl>
  )
}

interface PrintProps {
  title: string
  onTitle: (title: string) => void
  summary: string[]          // finished size, gauge
  materials: Materials
  abbreviations: Abbreviation[]
  parts: BuilderPart[]
  results: PartPattern[]
  notes: string[]
  onClose: () => void
}

// A full-page view of the pattern; printing (or "Save as PDF" in the print dialog) prints only this
export function PrintView({ title, onTitle, summary, materials, abbreviations, parts, results, notes, onClose }: PrintProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.classList.add('printing')
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.classList.remove('printing')
    }
  }, [onClose])

  return (
    <div className="print-view" role="dialog" aria-modal="true" aria-label="Printable pattern">
      <div className="print-toolbar">
        <label>
          Pattern name
          <input value={title} onChange={(e) => onTitle(e.target.value)} />
        </label>
        <button onClick={() => window.print()}>🖨️ Print / Save as PDF</button>
        <button className="secondary" onClick={onClose}>Close</button>
      </div>

      <article className="print-page">
        <h1>{title || 'Amigurumi pattern'}</h1>
        {summary.map((line) => <p key={line} className="print-summary">{line}</p>)}

        <section>
          <h2>Materials</h2>
          <MaterialsList materials={materials} />
        </section>

        <section>
          <h2>Abbreviations</h2>
          <p className="print-note">US crochet terms. Work in continuous rounds; mark the first stitch of each round.</p>
          <AbbreviationList abbreviations={abbreviations} />
        </section>

        {results.map((result, i) => (
          <section key={`${i}-${result.name}`} className="print-part">
            <h2>
              <span className="dot" style={{ background: parts[i]?.color }} /> {result.name}
              {result.rounds.length > 0 && <span className="print-count"> · {result.rounds.length} steps</span>}
            </h2>
            {result.warnings?.map((w) => <p key={w} className="print-note">Note: {w}</p>)}
            <ol>{result.rounds.map((round, k) => <li key={k}>{round}</li>)}</ol>
          </section>
        ))}

        <section>
          <h2>Assembly</h2>
          {notes.length > 0 ? (
            <>
              <p className="print-note">
                Count rounds from the magic ring. "Center front" is the middle of the side facing you; left and right
                are as you look at the piece.
              </p>
              <ol>{notes.map((n, i) => <li key={i}>{n}</li>)}</ol>
            </>
          ) : <p>Sew the pieces together as shown in your design.</p>}
        </section>
      </article>
    </div>
  )
}
