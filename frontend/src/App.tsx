import { useCallback, useEffect, useState } from 'react'
import { PanelLeftOpen, PanelRightOpen } from 'lucide-react'
import './App.css'
import type { Category } from './library'
import type { GizmoMode, TextureQuality } from './Preview3D'
import { ProfileEditor } from './ProfileEditor'
import { TemplatePicker } from './TemplatePicker'
import { useProject } from './useProject'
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
import { ModeSwitch, MODES } from './components/ModeSwitch'
import type { Mode } from './components/ModeSwitch'
import { PatternView } from './components/PatternView'
import { TopBar } from './components/TopBar'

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
  const [category, setCategory] = useState<Category>('basic')
  const [gizmo, setGizmo] = useState<GizmoMode>('translate')
  const [snap, setSnap] = useState(true)
  const [dialog, setDialog] = useState<'templates' | 'yarn' | null>(null)
  const [sheet, setSheet] = useState<'library' | 'inspector' | null>(null) // phones: which bottom sheet is up
  const [printSoon, setPrintSoon] = useState(false)
  const phone = useMediaQuery('(max-width: 760px)')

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

  // ---------- Keyboard shortcuts ----------
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isTyping(e.target) || project.editing || dialog) return
      const mod = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()

      if (mod && key === 'p') { e.preventDefault(); void exportPattern(); return }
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
      else if (e.key === '0') setZoom(1)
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
      <TopBar projectName={project.projectName} onProjectName={project.setProjectName} mode={mode} onMode={setMode}
        canUndo={project.history.canUndo} canRedo={project.history.canRedo}
        onUndo={project.history.undo} onRedo={project.history.redo}
        onTemplates={() => setDialog('templates')} onYarn={() => setDialog('yarn')} yarnSummary={yarnSummary}
        onExport={() => void exportPattern()} exporting={project.loading} />

      <main className="workspace">
        {mode === 'design' && (
          <div className={`design ${libraryOpen ? '' : 'no-library'} ${inspectorOpen ? '' : 'no-inspector'}`}>
            <aside className={panelClass('library', libraryOpen)} aria-label="Parts library" inert={libraryHidden}>
              <LibraryPanel category={category} onCategory={setCategory} sheet={phone}
                onAdd={(preset) => { project.addPart(preset); if (phone) setSheet(null) }}
                onDrawCustom={() => { project.setEditing({ partId: null }); setSheet(null) }}
                onCollapse={() => (phone ? setSheet(null) : setLibraryOpen(false))} />
            </aside>

            <CanvasArea project={project} view={view} onView={setView} zoom={zoom} onZoom={setZoom}
              gizmo={gizmo} onGizmo={setGizmo} snap={snap} onSnap={setSnap} quality={quality} onQuality={setQuality}
              onTemplates={() => setDialog('templates')} onOpenLibrary={openLibrary} onOpenInspector={openInspector} />

            <aside className={panelClass('inspector', inspectorOpen)} aria-label="Inspector" inert={inspectorHidden}>
              <Inspector project={project} sheet={phone} onYarn={() => setDialog('yarn')}
                onMakePattern={() => void makePattern()}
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

        {mode === 'pattern' && (
          <PatternView project={project} onMake={() => void project.generate()} onPrint={() => window.print()}
            onDesign={() => setMode('design')} />
        )}

        {mode === 'crochet' && (
          <CrochetMode project={project} partIndex={crochetPart} onPartIndex={setCrochetPart}
            onPattern={() => setMode('pattern')} />
        )}
      </main>

      <ModeSwitch mode={mode} onMode={setMode} variant="tabbar" />

      {dialog === 'templates' && (
        <Dialog title="Start from a template" onClose={closeDialog} wide>
          <p className="muted dialog-intro">Each one is made from library parts, so you can change anything afterwards.</p>
          <TemplatePicker onPick={(t) => {
            if (project.startFrom(t)) { setDialog(null); setMode('design'); setSheet(null) }
          }} />
        </Dialog>
      )}
      {dialog === 'yarn' && (
        <Dialog title="Yarn & hook" onClose={closeDialog}>
          <YarnHelper yarn={project.yarn} onYarn={project.setYarn} ownGauge={project.ownGauge}
            onOwnGauge={project.setOwnGauge} gauge={project.gauge} parts={project.parts}
            patternGauge={project.results.length > 0 ? project.patternGauge : null}
            onKeepSize={() => void project.generate()} busy={project.loading} />
        </Dialog>
      )}
      {project.editing && (
        <ProfileEditor initial={project.editorInitial} stitchesPerInch={project.gauge.stitchesPerInch}
          rowsPerInch={project.gauge.rowsPerInch} onSave={project.saveCustomShape} onCancel={() => project.setEditing(null)} />
      )}
    </div>
  )
}
