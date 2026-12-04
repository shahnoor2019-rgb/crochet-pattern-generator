import { AlertTriangle, BookOpen, PencilRuler, Printer, RefreshCw } from 'lucide-react'
import { AbbreviationList, MaterialsList } from '../PatternDocument'
import type { Project } from '../useProject'
import { IconButton } from './IconButton'
import { shortcut } from './keys'

// "Rnd 5: (3 sc, inc) x6 [30]" -> label, instruction, stitch count; anything else is a note
export function splitRound(line: string) {
  const m = /^((?:Rnd|Row) \d+): (.*?)(?: \[(\d+)\])?$/.exec(line)
  return m ? { label: m[1], text: m[2], count: m[3] ? Number(m[3]) : null } : { label: null, text: line, count: null }
}

interface Props {
  project: Project
  onMake: () => void
  onPrint: () => void
  onDesign: () => void
}

export function PatternView({ project, onMake, onPrint, onDesign }: Props) {
  const { results, parts } = project

  if (results.length === 0) {
    return (
      <div className="doc-scroll">
        <div className="empty-state static">
          <BookOpen size={44} aria-hidden="true" className="empty-icon" />
          {parts.length === 0 ? (
            <>
              <h2>Nothing to write up yet</h2>
              <p className="muted">Pick a template or add a shape in Design, then come back for the full pattern.</p>
              <IconButton icon={PencilRuler} label="Go to Design" showLabel variant="soft" onClick={onDesign} />
            </>
          ) : (
            <>
              <h2>Your pattern isn't made yet</h2>
              <p className="muted">It takes a second: every part's rounds, the materials and how to sew it together.</p>
              <IconButton icon={BookOpen} label={project.loading ? 'Making pattern…' : 'Make the pattern'} showLabel
                variant="primary" onClick={onMake} disabled={project.loading} />
            </>
          )}
          {project.error && <p className="error" role="alert">{project.error}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="doc-scroll">
      <div className="doc-toolbar">
        {project.stale ? (
          <p className="doc-status warn"><AlertTriangle size={16} aria-hidden="true" /> Your design or yarn changed since this pattern was made.</p>
        ) : (
          <p className="doc-status muted">Up to date with your design</p>
        )}
        <div className="doc-actions">
          <IconButton icon={RefreshCw} label={project.loading ? 'Updating…' : 'Update pattern'} showLabel
            variant={project.stale ? 'primary' : 'soft'} onClick={onMake} disabled={project.loading} />
          <IconButton icon={Printer} label="Print / Save as PDF" showLabel variant={project.stale ? 'soft' : 'primary'}
            shortcut={shortcut('P')} onClick={onPrint} />
        </div>
      </div>
      {project.error && <p className="error doc-error" role="alert">{project.error}</p>}

      <article className="pattern-doc">
        <header className="doc-head">
          <h1>{project.projectName || 'Amigurumi pattern'}</h1>
          {project.patternSummary.map((line) => <p key={line} className="muted">{line}</p>)}
        </header>

        <section>
          <h2>Materials</h2>
          <MaterialsList materials={project.materials} />
        </section>

        <section>
          <h2>Abbreviations</h2>
          <p className="muted small">US crochet terms. Work in continuous rounds and mark the first stitch of each round.</p>
          <AbbreviationList abbreviations={project.abbreviations} />
        </section>

        <section>
          <h2>Parts</h2>
          {results.map((result, i) => (
            <section key={`${i}-${result.name}`} className="doc-part">
              <h3>
                <span className="dot" style={{ background: parts[i]?.color }} />
                {result.name}
                <span className="tag">{result.rounds.filter((r) => splitRound(r).label).length} rounds</span>
              </h3>
              {result.warnings?.map((w) => <p key={w} className="note-warn small">Note: {w}</p>)}
              <ol className="round-list">
                {result.rounds.map((line, k) => {
                  const r = splitRound(line)
                  return r.label ? (
                    <li key={k} className="tabular">
                      <span className="round-label">{r.label}</span>
                      <span className="round-text">{r.text}</span>
                      <span className="round-count">{r.count !== null ? `${r.count} sts` : ''}</span>
                    </li>
                  ) : (
                    <li key={k} className="round-note">{r.text}</li>
                  )
                })}
              </ol>
            </section>
          ))}
        </section>

        <section>
          <h2>Assembly</h2>
          {project.notes.length > 0 ? (
            <>
              <p className="muted small">
                Count rounds from the magic ring. "Center front" is the middle of the side facing you; left and right
                are as you look at the piece.
              </p>
              <ol className="assembly-list">{project.notes.map((n, i) => <li key={i}>{n}</li>)}</ol>
            </>
          ) : (
            <p className="muted">No parts touch each other yet. Move them together in Design to get sewing steps.</p>
          )}
        </section>
      </article>
    </div>
  )
}
