import { useCallback, useEffect, useState } from 'react'
import { PanelLeftOpen, PanelRightOpen } from 'lucide-react'
import './App.css'
import type { SavedShape } from './libraryApi'
import type { GizmoMode, TextureQuality } from './Preview3D'
import { ProfileEditor } from './ProfileEditor'
import type { CustomShapeDraft } from './ProfileEditor'
import { TemplatePicker } from './TemplatePicker'
import { useProject } from './useProject'
import { useShapeLibrary } from './useShapeLibrary'
import { useStoredState } from './useStoredState'
import { YarnHelper } from './YarnHelper'
import { hookLabel, yarnLabel } from './yarn'
import { CanvasArea, ZOOM_MAX, ZOOM_MIN } from './components/CanvasArea'
import type { View } from './components/CanvasArea'
import { CrochetMode } from './components/CrochetMode'
import { Dialog } from './components/Dialog'
import { IconButton } from './components/IconButton'
import { Inspector } from './components/Inspector'
import { isTyping } from './components/keys'
import { LibraryPanel } from './components/LibraryPanel'
import type { LibraryTab } from './components/LibraryPanel'
import { MyPatterns } from './components/MyPatterns'
import { ModeSwitch, MODES } from './components/ModeSwitch'
import type { Mode } from './components/ModeSwitch'
import { PatternView } from './components/PatternView'
import { SaveDialog } from './components/SaveDialog'
import { Toast } from './components/Toast'
import { TopBar } from './components/TopBar'

// Phones: narrow (portrait) or short (landscape). Keep in step with the matching @media rules in App.css.
const PHONE_QUERY = '(max-width: 760px), (max-height: 500px)'

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return matches
}

export default function App() {
  const project = useProject()
  const saved = project.saved
  const shapeLibrary = useShapeLibrary(project.notify)

  // Workspace layout, remembered between visits
  const [mode, setMode] = useStoredState<Mode>('crochet.v2.mode', 'design')
  const [view, setView] = useStoredState<View>('crochet.v2.view', 'split')
  const [libraryOpen, setLibraryOpen] = useStoredState('crochet.v2.libraryOpen', true)
  const [inspectorOpen, setInspectorOpen] = useStoredState('crochet.v2.inspectorOpen', true)
  const [crochetPart, setCrochetPart] = useStoredState('crochet.v2.crochetPart', 0)
  // Lighter yarn textures for phones and older laptops
  const [quality, setQuality] = useStoredState<TextureQuality>('crochet.v2.textureQuality',
    window.matchMedia('(pointer: coarse)').matches ? 'low' : 'high')

  const [zoom, setZoom] = useState(1)
  const [category, setCategory] = useState<LibraryTab>('basic')
  const [page, setPage] = useState<'workspace' | 'patterns'>('workspace') // the My patterns page, or the workspace
  const [editingShape, setEditingShape] = useState<{ shape: SavedShape; draft: CustomShapeDraft } | null>(null)
  const [gizmo, setGizmo] = useState<GizmoMode>('translate')
  const [snap, setSnap] = useState(true)
  const [dialog, setDialog] = useState<'templates' | 'yarn' | null>(null)
  const [sheet, setSheet] = useState<'library' | 'inspector' | null>(null) // phones: which bottom sheet is up
  const [printSoon, setPrintSoon] = useState(false)
  const phone = useMediaQuery(PHONE_QUERY)

  const closeDialog = useCallback(() => setDialog(null), [])

  // ---------- Making and exporting the pattern ----------
  async function makePattern() {
    if (await project.generate()) setMode('pattern')
  }

  async function exportPattern() {
    const ready = project.results.length > 0 && !project.stale
    const ok = ready || (await project.generate())
    setMode('pattern')
    if (ok) setPrintSoon(true)
  }

  // Print once Pattern mode is on screen
  useEffect(() => {
    if (!printSoon || mode !== 'pattern' || project.results.length === 0) return
    const frame = requestAnimationFrame(() => { setPrintSoon(false); window.print() })
    return () => cancelAnimationFrame(frame)
  }, [printSoon, mode, project.results.length])

  function openLibrary() {
    if (phone) setSheet('library')
    else setLibraryOpen(true)
  }
  function openInspector() {
    if (phone) setSheet('inspector')
    else setInspectorOpen(true)
  }

  const showMode = (m: Mode) => { setPage('workspace'); setMode(m) }

  // ---------- Keyboard shortcuts ----------
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      const covered = document.querySelector('.dialog-backdrop, .modal-backdrop') !== null
      // Save works from anywhere, even while typing in a field
      if (mod && key === 's' && !e.shiftKey && !e.altKey) {
        e.preventDefault()
        if (!covered && !e.repeat) void saved.save()
        return
      }
      if (isTyping(e.target) || project.editing || dialog || covered) return

      if (mod && key === 'p') { e.preventDefault(); void exportPattern(); return }
      if (page !== 'workspace') return
      if (!mod && !e.altKey) {
        const m = MODES.find((x) => x.key === e.key)
        if (m) { setMode(m.id); return }
      }
      if (mode !== 'design') return

      if (mod && key === 'z') { e.preventDefault(); if (e.shiftKey) project.history.redo(); else project.history.undo(); return }
      if (mod && key === 'y') { e.preventDefault(); project.history.redo(); return }
      if (mod && key === 'd') { e.preventDefault(); if (!e.repeat) project.duplicateSelected(); return }
      if (mod) return
      if ((e.key === 'Delete' || e.key === 'Backspace') && project.selected) { e.preventDefault(); project.deleteSelected() }
      else if (e.key === 'Escape') { if (sheet) setSheet(null); else project.setSelectedId(null) }
      else if (key === 'w') setGizmo('translate')
      else if (key === 'e') setGizmo('rotate')
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(ZOOM_MAX, z + 0.25))
      else if (e.key === '-' || e.key === '_') setZoom((z) => Math.max(ZOOM_MIN, z - 0.25))
      else if (e.key === '0') project.requestFit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const yarnSummary = project.yarn.ownGauge ? 'Your own gauge' : `${yarnLabel(project.yarn)} · ${hookLabel(project.yarn.hookMm)}`
  const panelClass = (which: 'library' | 'inspector', open: boolean) =>
    `panel panel-${which} ${phone ? `sheet ${sheet === which ? 'open' : ''}` : open ? '' : 'collapsed'}`
  const libraryHidden = phone ? sheet !== 'library' : !libraryOpen
  const inspectorHidden = phone ? sheet !== 'inspector' : !inspectorOpen

  return (
    <div className={`app mode-${mode}`}>
      <TopBar projectName={project.projectName} onProjectName={project.setProjectName} mode={mode} onMode={showMode}
        canUndo={project.history.canUndo} canRedo={project.history.canRedo}
        onUndo={project.history.undo} onRedo={project.history.redo}
        onTemplates={() => setDialog('templates')} onNewProject={() => { setPage('workspace'); setDialog('templates') }}
        onYarn={() => setDialog('yarn')} yarnSummary={yarnSummary}
        onExport={() => { setPage('workspace'); void exportPattern() }} exporting={project.loading}
        saveStatus={saved.dirty ? 'unsaved' : saved.savedId ? 'saved' : 'new'} saving={saved.saving}
        onSave={() => void saved.save()} onLibraryPage={page === 'patterns'}
        onMyPatterns={() => setPage(page === 'patterns' ? 'workspace' : 'patterns')} />

      <main className="workspace">
        {page === 'patterns' && (
          <MyPatterns project={project} onOpened={() => { setPage('workspace'); setMode('design') }}
            onBack={() => setPage('workspace')} />
        )}

        {page === 'workspace' && mode === 'design' && (
          <div className={`design ${libraryOpen ? '' : 'no-library'} ${inspectorOpen ? '' : 'no-inspector'}`}>
            <aside className={panelClass('library', libraryOpen)} aria-label="Parts library" inert={libraryHidden}>
              <LibraryPanel category={category} onCategory={setCategory} sheet={phone}
                onAdd={(preset) => { project.addPart(preset); if (phone) setSheet(null) }}
                onDrawCustom={() => { project.setEditing({ partId: null }); setSheet(null) }}
                onCollapse={() => (phone ? setSheet(null) : setLibraryOpen(false))}
                shapes={shapeLibrary}
                onAddShape={(draft) => { project.addCustomShape(draft); if (phone) setSheet(null) }}
                onEditShape={(shape, draft) => { setEditingShape({ shape, draft }); setSheet(null) }} />
            </aside>

            <CanvasArea project={project} view={view} onView={setView} zoom={zoom} onZoom={setZoom}
              gizmo={gizmo} onGizmo={setGizmo} snap={snap} onSnap={setSnap} quality={quality} onQuality={setQuality}
              onTemplates={() => setDialog('templates')} onOpenLibrary={openLibrary} onOpenInspector={openInspector} />

            <aside className={panelClass('inspector', inspectorOpen)} aria-label="Inspector" inert={inspectorHidden}>
              <Inspector project={project} sheet={phone} onYarn={() => setDialog('yarn')}
                onSaveShape={(p) => p.profile && void shapeLibrary.save(
                  { name: p.name, width: p.width, height: p.height, color: p.color, profile: p.profile })}
                onMakePattern={() => void makePattern()}
                onStartOver={() => { setSheet(null); setDialog('templates') }}
                onDelete={() => { project.deleteSelected(); setSheet(null) }}
                onCollapse={() => (phone ? setSheet(null) : setInspectorOpen(false))} />
            </aside>

            {!phone && !libraryOpen && (
              <IconButton icon={PanelLeftOpen} label="Show parts" className="rail-btn rail-left" variant="soft"
                onClick={() => setLibraryOpen(true)} />
            )}
            {!phone && !inspectorOpen && (
              <IconButton icon={PanelRightOpen} label="Show inspector" className="rail-btn rail-right" variant="soft"
                onClick={() => setInspectorOpen(true)} />
            )}
            {phone && sheet && <div className="sheet-backdrop" onClick={() => setSheet(null)} aria-hidden="true" />}
          </div>
        )}

        {page === 'workspace' && mode === 'pattern' && (
          <PatternView project={project} onMake={() => void project.generate()} onPrint={() => window.print()}
            onDesign={() => setMode('design')} />
        )}

        {page === 'workspace' && mode === 'crochet' && (
          <CrochetMode project={project} partIndex={crochetPart} onPartIndex={setCrochetPart}
            onPattern={() => setMode('pattern')} />
        )}
      </main>

      <ModeSwitch mode={page === 'patterns' ? null : mode} onMode={showMode} variant="tabbar" />
      {(page !== 'workspace' || mode !== 'design') && <Toast notice={project.notice} />}

      {project.welcoming && (
        <Dialog title="Start from a template" onClose={project.closeWelcome} wide>
          <p className="muted dialog-intro">
            Welcome! Pick an animal to begin, or start with a blank canvas. Each one is made from library parts,
            so you can change anything afterwards.
          </p>
          <TemplatePicker onPick={project.welcome} />
        </Dialog>
      )}
      {dialog === 'templates' && !project.welcoming && (
        <Dialog title="Start from a template" onClose={closeDialog} wide>
          <p className="muted dialog-intro">Each one is made from library parts, so you can change anything afterwards.</p>
          <TemplatePicker onPick={(t) => {
            if (project.startFrom(t)) { setDialog(null); showMode('design'); setSheet(null) }
          }} />
        </Dialog>
      )}
      {dialog === 'yarn' && (
        <Dialog title="Yarn & hook" onClose={closeDialog}>
          <YarnHelper yarn={project.yarn} onYarn={project.setYarn} ownGauge={project.ownGauge}
            onOwnGauge={project.setOwnGauge} gauge={project.gauge} parts={project.parts}
            patternGauge={project.results.length > 0 ? project.patternGauge : null}
            onKeepSize={() => void project.generate()} busy={project.loading}
            onRescale={(from, to) => void project.rescaleForGauge(from, to)} />
        </Dialog>
      )}
      {project.editing && (
        <ProfileEditor initial={project.editorInitial} stitchesPerInch={project.gauge.stitchesPerInch}
          rowsPerInch={project.gauge.rowsPerInch} onSave={project.saveCustomShape} onCancel={() => project.setEditing(null)}
          onSaveToLibrary={shapeLibrary.save} />
      )}
      {editingShape && (
        <ProfileEditor initial={editingShape.draft} heading={`Edit “${editingShape.shape.title}” in My shapes`}
          saveLabel="Save shape" stitchesPerInch={project.gauge.stitchesPerInch} rowsPerInch={project.gauge.rowsPerInch}
          onCancel={() => setEditingShape(null)}
          onSave={async (draft) => { if (await shapeLibrary.update(editingShape.shape.id, draft)) setEditingShape(null) }} />
      )}

      {saved.asking && (
        <SaveDialog initial={{ title: project.projectName, description: saved.description, tags: saved.tags }}
          onSave={saved.saveNew} onClose={() => saved.setAsking(false)} />
      )}
      {saved.restoreOffer && !saved.asking && (
        <Dialog title="Welcome back" onClose={saved.dismissRestore}>
          <div className="form">
            <p>
              You closed the app with unsaved changes to <b>{project.projectName || 'your design'}</b>.
              They were kept in this browser, so nothing is lost.
            </p>
            <div className="form-actions">
              {saved.savedId ? (
                <button type="button" className="btn btn-soft" onClick={() => void saved.revert()}>
                  Go back to the saved version
                </button>
              ) : (
                <button type="button" className="btn btn-soft" onClick={() => { saved.dismissRestore(); saved.setAsking(true) }}>
                  Save it now
                </button>
              )}
              <button type="button" className="btn btn-primary" autoFocus onClick={saved.dismissRestore}>
                Keep my changes
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
