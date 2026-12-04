import { useEffect } from 'react'
import { BookOpen, Check, ChevronRight, Minus, PartyPopper, Plus, Repeat } from 'lucide-react'
import { progressKey } from '../useProject'
import type { Project } from '../useProject'
import { IconButton } from './IconButton'
import { isTyping } from './keys'
import { splitRound } from './PatternView'

interface Props {
  project: Project
  partIndex: number
  onPartIndex: (index: number) => void
  onPattern: () => void
}

const percent = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100))

// A focus view for actually crocheting: one round at a time, big enough to read from your lap
export function CrochetMode({ project, partIndex, onPartIndex, onPattern }: Props) {
  const { results, parts } = project
  const index = Math.min(Math.max(0, partIndex), Math.max(0, results.length - 1))
  const result = results[index]
  const key = result ? progressKey(result, index) : ''
  const total = result?.rounds.length ?? 0
  const done = result ? project.doneIn(result, index) : 0
  const finishedPart = result !== undefined && done === total
  const nextPart = results.findIndex((r, i) => i !== index && project.doneIn(r, i) < r.rounds.length)

  const step = (by: number) => { if (result) project.setDone(key, done + by, total) }

  // Space, Enter or → counts a round; ← or Backspace takes one back
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); step(1) }
      else if (e.key === 'ArrowLeft' || e.key === 'Backspace') { e.preventDefault(); step(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!result) {
    return (
      <div className="crochet">
        <div className="empty-state static">
          <Repeat size={44} aria-hidden="true" className="empty-icon" />
          <h2>Ready when you are</h2>
          <p className="muted">Make the pattern first, then count your rounds here, one at a time.</p>
          <IconButton icon={BookOpen} label="Go to Pattern" showLabel variant="primary" onClick={onPattern} />
        </div>
      </div>
    )
  }

  const current = finishedPart ? null : splitRound(result.rounds[done])
  const upcoming = result.rounds.slice(done + 1, done + 4).map(splitRound)
  const allDone = project.totalRounds > 0 && project.totalDone === project.totalRounds

  return (
    <div className="crochet">
      <nav className="part-chips" aria-label="Parts">
        {results.map((r, i) => {
          const d = project.doneIn(r, i)
          const complete = d === r.rounds.length
          return (
            <button key={progressKey(r, i)} type="button" className={`chip ${i === index ? 'on' : ''}`}
              aria-current={i === index ? 'true' : undefined} onClick={() => onPartIndex(i)}>
              <span className="dot" style={{ background: parts[i]?.color }} />
              <span>{r.name}</span>
              {complete ? <Check size={14} aria-label="done" /> : <span className="chip-count tabular">{d}/{r.rounds.length}</span>}
            </button>
          )
        })}
      </nav>

      <div className="crochet-main">
        <p className="crochet-part">
          <span className="dot big" style={{ background: parts[index]?.color }} /> {result.name}
        </p>

        {current ? (
          <div className="crochet-now" aria-live="polite">
            <p className="crochet-round tabular" key={`${index}-${done}`}>{current.label ?? `Step ${done + 1}`}</p>
            <p className="crochet-text tabular">{current.text}</p>
            {current.count !== null && <p className="crochet-count tabular">{current.count} stitches</p>}
          </div>
        ) : (
          <div className="crochet-now done" aria-live="polite">
            <PartyPopper size={56} aria-hidden="true" />
            <p className="crochet-text">{allDone ? 'All done! Time to stuff and sew.' : `${result.name} is finished!`}</p>
            {nextPart >= 0 && (
              <IconButton icon={ChevronRight} label={`Next: ${results[nextPart].name}`} showLabel variant="primary"
                onClick={() => onPartIndex(nextPart)} />
            )}
          </div>
        )}

        <div className="counter-buttons">
          <button type="button" className="count-btn minus" onClick={() => step(-1)} disabled={done === 0}
            aria-label="Undo one round" data-tip="Back one (←)" data-tip-side="up">
            <Minus size={36} aria-hidden="true" />
          </button>
          <button type="button" className="count-btn plus" onClick={() => step(1)} disabled={finishedPart}
            aria-label="Round done" data-tip="Round done (Space)" data-tip-side="up">
            <Plus size={40} aria-hidden="true" />
            <span>Round done</span>
          </button>
        </div>

        <div className="crochet-progress">
          <div className="bar-label"><span>{result.name}</span><span className="tabular">{done} / {total}</span></div>
          <div className="bar" role="progressbar" aria-label={`${result.name} progress`} aria-valuenow={percent(done, total)}
            aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${percent(done, total)}%` }} />
          </div>
          <div className="bar-label"><span>Whole project</span><span className="tabular">{project.totalDone} / {project.totalRounds}</span></div>
          <div className="bar bar-project" role="progressbar" aria-label="Project progress"
            aria-valuenow={percent(project.totalDone, project.totalRounds)} aria-valuemin={0} aria-valuemax={100}>
            <div style={{ width: `${percent(project.totalDone, project.totalRounds)}%` }} />
          </div>
        </div>

        {upcoming.length > 0 && (
          <section className="upcoming">
            <h3>Coming up</h3>
            <ol>
              {upcoming.map((r, k) => (
                <li key={k} className="tabular">
                  <span className="round-label">{r.label ?? `Step ${done + k + 2}`}</span>
                  <span className="round-text">{r.text}</span>
                  {r.count !== null && <span className="round-count">{r.count} sts</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <button type="button" className="btn btn-ghost reset-part" onClick={() => project.setDone(key, 0, total)}
          disabled={done === 0}>
          Start this part over
        </button>
      </div>
    </div>
  )
}
