import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, Copy, Download, FolderOpen, Heart, PencilLine, RefreshCw, Search, Trash2, Upload,
} from 'lucide-react'
import { designFile, download, FileError, pickFile, readFile } from '../designFile'
import { designs } from '../libraryApi'
import type { DesignQuery, DesignSummary, SortBy } from '../libraryApi'
import { designThumbnail } from '../thumbnail'
import type { Project } from '../useProject'
import { designSize } from '../yarn'
import { WEIGHTS } from '../yarnData'
import { ConfirmDialog, RenameDialog } from './AskDialog'
import { IconButton } from './IconButton'

const PAGE = 48

// Filters: each option is a range of the saved columns
const PART_RANGES: Record<string, Pick<DesignQuery, 'minParts' | 'maxParts'>> = {
  any: {}, few: { maxParts: 5 }, some: { minParts: 6, maxParts: 15 }, many: { minParts: 16 },
}
const HEIGHT_RANGES: Record<string, Pick<DesignQuery, 'minHeight' | 'maxHeight'>> = {
  any: {}, small: { maxHeight: 4 }, medium: { minHeight: 4, maxHeight: 8 }, large: { minHeight: 8 },
}

const edited = (iso: string) => {
  const date = new Date(iso)
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000)
  if (days < 1 && new Date().toDateString() === date.toDateString()) {
    return `today, ${date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
  }
  if (days < 7) return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(-Math.max(1, days), 'day')
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}
const weightName = (id: string | null) => WEIGHTS.find((w) => w.id === id)?.name.toLowerCase() ?? null

interface Props {
  project: Project
  onOpened: () => void // go back to the workspace with the design open
  onBack: () => void
}

// "My patterns": every saved design, with search, filters and sorting
export function MyPatterns({ project, onOpened, onBack }: Props) {
  const saved = project.saved
  const [q, setQ] = useState('')
  const [parts, setParts] = useState('any')
  const [height, setHeight] = useState('any')
  const [yarnWeight, setYarnWeight] = useState('')
  const [sort, setSort] = useState<SortBy>('updated')

  const [items, setItems] = useState<DesignSummary[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [renaming, setRenaming] = useState<DesignSummary | null>(null)
  const [deleting, setDeleting] = useState<DesignSummary | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const request = useRef(0)

  const filtered = q.trim() !== '' || parts !== 'any' || height !== 'any' || yarnWeight !== ''

  const load = useCallback(async (page = 0) => {
    const id = ++request.current
    setLoading(true)
    try {
      const result = await designs.search({
        q: q.trim(), ...PART_RANGES[parts], ...HEIGHT_RANGES[height], yarnWeight: yarnWeight || undefined,
        sort, page, size: PAGE,
      })
      if (id !== request.current) return // a newer search has started
      setItems((old) => (page === 0 ? result.items : [...old, ...result.items]))
      setTotal(result.total)
      setError('')
    } catch (e) {
      if (id === request.current) setError((e as Error).message)
    } finally {
      if (id === request.current) setLoading(false)
    }
  }, [q, parts, height, yarnWeight, sort])

  // search as you type, a moment after you stop
  useEffect(() => {
    const timer = setTimeout(() => void load(0), q ? 250 : 0)
    return () => clearTimeout(timer)
  }, [load, q])

  async function open(item: DesignSummary) {
    if (saved.dirty && item.id !== saved.savedId
      && !window.confirm(`“${project.projectName}” has unsaved changes. Open “${item.title}” anyway and lose them?`)) return
    setBusyId(item.id)
    try {
      if (saved.open(await designs.get(item.id))) onOpened()
    } catch (e) {
      project.notify(`Couldn't open “${item.title}”: ${(e as Error).message}`)
    } finally {
      setBusyId(null)
    }
  }

  async function duplicate(item: DesignSummary) {
    setBusyId(item.id)
    try {
      await designs.duplicate(item.id)
      await load(0)
    } catch (e) {
      project.notify(`Couldn't duplicate “${item.title}”: ${(e as Error).message}`)
    } finally {
      setBusyId(null)
    }
  }

  async function exportDesign(item: DesignSummary) {
    try {
      const full = await designs.get(item.id)
      download(designFile(full.title, full.description, full.tags, full.data))
    } catch (e) {
      project.notify(`Couldn't export “${item.title}”: ${(e as Error).message}`)
    }
  }

  async function remove(item: DesignSummary) {
    try {
      await designs.remove(item.id)
      saved.deletedElsewhere(item.id)
      setItems((list) => list.filter((x) => x.id !== item.id))
      setTotal((n) => n - 1)
      project.notify(`Deleted “${item.title}”.`)
    } catch (e) {
      project.notify(`Couldn't delete “${item.title}”: ${(e as Error).message}`)
    }
  }

  // Import a .crochet.json design into My patterns
  async function importFile() {
    try {
      const text = await pickFile()
      if (text === null) return
      const file = readFile(text)
      if (file.format !== 'crochet-design') {
        throw new FileError('That file is a custom shape. Import it under My shapes in the parts library.')
      }
      const height = designSize(file.design.project.parts).height
      await designs.create({
        title: file.name, description: file.description, tags: file.tags, data: file.design,
        thumbnail: await designThumbnail(file.design.project.parts),
        finishedHeight: height > 0 ? Math.round(height * 100) / 100 : null,
      })
      project.notify(`Imported “${file.name}”.`)
      setSort('updated')
      await load(0)
    } catch (e) {
      project.notify(`Couldn't import that file. ${(e as Error).message}`)
    }
  }

  return (
    <div className="library-page">
      <header className="library-head">
        <div className="library-title">
          <IconButton icon={ArrowLeft} label="Back to your design" onClick={onBack} />
          <h1>My patterns</h1>
          {!loading && !error && <span className="muted small">{total} saved</span>}
        </div>
        <div className="library-tools">
          <label className="search">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names, notes and tags" />
          </label>
          <select value={parts} onChange={(e) => setParts(e.target.value)} aria-label="Number of parts">
            <option value="any">Any number of parts</option>
            <option value="few">Up to 5 parts</option>
            <option value="some">6–15 parts</option>
            <option value="many">16+ parts</option>
          </select>
          <select value={height} onChange={(e) => setHeight(e.target.value)} aria-label="Finished size">
            <option value="any">Any size</option>
            <option value="small">Small (under 4 in)</option>
            <option value="medium">Medium (4–8 in)</option>
            <option value="large">Large (over 8 in)</option>
          </select>
          <select value={yarnWeight} onChange={(e) => setYarnWeight(e.target.value)} aria-label="Yarn weight">
            <option value="">Any yarn</option>
            {WEIGHTS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortBy)} aria-label="Sort by">
            <option value="updated">Recently edited</option>
            <option value="name">Name</option>
            <option value="created">Newest first</option>
          </select>
          <IconButton icon={Upload} label="Import" showLabel variant="soft" onClick={() => void importFile()}
            data-tip="Add a .crochet.json file" />
        </div>
      </header>

      <div className="library-scroll">
        {error ? (
          <div className="empty-state static">
            <h2>Couldn't load your patterns</h2>
            <p className="muted">{error}</p>
            <div className="empty-actions">
              <IconButton icon={RefreshCw} label="Try again" showLabel variant="primary" onClick={() => void load(0)} />
            </div>
          </div>
        ) : !loading && items.length === 0 ? (
          <div className="empty-state static">
            <Heart className="empty-icon" size={40} aria-hidden="true" />
            {filtered ? (
              <>
                <h2>Nothing matches</h2>
                <p className="muted">Try other words, or clear the filters.</p>
                <div className="empty-actions">
                  <button type="button" className="btn btn-soft"
                    onClick={() => { setQ(''); setParts('any'); setHeight('any'); setYarnWeight('') }}>Clear filters</button>
                </div>
              </>
            ) : (
              <>
                <h2>No saved patterns yet</h2>
                <p className="muted">Design something and press Save!</p>
                <div className="empty-actions">
                  <IconButton icon={ArrowLeft} label="Back to designing" showLabel variant="primary" onClick={onBack} />
                  <IconButton icon={Upload} label="Import a file" showLabel variant="soft" onClick={() => void importFile()} />
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <ul className="pattern-grid" aria-busy={loading}>
              {items.map((item) => (
                <li key={item.id} className={`pattern-card ${item.id === saved.savedId ? 'current' : ''}`}>
                  <button type="button" className="pattern-thumb" onClick={() => void open(item)} disabled={busyId === item.id}
                    aria-label={`Open ${item.title}`}>
                    {item.thumbnail ? <img src={item.thumbnail} alt="" /> : <span className="muted small">No picture</span>}
                    {item.id === saved.savedId && <span className="tag current-tag">Open now</span>}
                  </button>
                  <div className="pattern-info">
                    <h2 title={item.title}>{item.title}</h2>
                    <p className="muted small">Edited {edited(item.updatedAt)}</p>
                    <p className="pattern-facts small">
                      {item.partCount} {item.partCount === 1 ? 'part' : 'parts'}
                      {item.finishedHeight ? ` · ${Math.round(item.finishedHeight * 2) / 2} in tall` : ''}
                      {weightName(item.yarnWeight) ? ` · ${weightName(item.yarnWeight)}` : ''}
                    </p>
                    {item.tags.length > 0 && (
                      <p className="pattern-tags">{item.tags.map((t) => <span key={t} className="tag">{t}</span>)}</p>
                    )}
                  </div>
                  <div className="pattern-actions">
                    <IconButton icon={FolderOpen} label="Open" showLabel variant="primary" tipSide="up"
                      onClick={() => void open(item)} disabled={busyId === item.id} />
                    <IconButton icon={PencilLine} label="Rename" tipSide="up" onClick={() => setRenaming(item)} />
                    <IconButton icon={Copy} label="Duplicate" tipSide="up" onClick={() => void duplicate(item)}
                      disabled={busyId === item.id} />
                    <IconButton icon={Download} label="Export as a file" tipSide="up" onClick={() => void exportDesign(item)} />
                    <IconButton icon={Trash2} label="Delete" tipSide="up" className="danger-hover" onClick={() => setDeleting(item)} />
                  </div>
                </li>
              ))}
            </ul>
            {items.length < total && (
              <div className="load-more">
                <button type="button" className="btn btn-soft" disabled={loading}
                  onClick={() => void load(Math.floor(items.length / PAGE))}>
                  {loading ? 'Loading…' : 'Show more'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {renaming && (
        <RenameDialog title="Rename pattern" initial={renaming.title} onClose={() => setRenaming(null)}
          onRename={async (name) => {
            const result = await designs.rename(renaming.id, name)
            saved.renamedElsewhere(result.id, result.title)
            setItems((list) => list.map((x) => (x.id === result.id ? { ...x, title: result.title, updatedAt: result.updatedAt } : x)))
          }} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete pattern?" confirm="Delete" onClose={() => setDeleting(null)}
          onConfirm={() => void remove(deleting)}>
          <p>“{deleting.title}” will be deleted from My patterns. This can't be undone.</p>
          {deleting.id === saved.savedId && (
            <p className="muted small">It's open now: it stays on your canvas as an unsaved design.</p>
          )}
        </ConfirmDialog>
      )}
    </div>
  )
}
