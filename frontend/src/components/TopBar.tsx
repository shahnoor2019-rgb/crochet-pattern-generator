import { CloudCheck, Download, FolderHeart, LayoutTemplate, Redo2, Save, Undo2 } from 'lucide-react'
import { IconButton } from './IconButton'
import { Logo } from './Logo'
import { ModeSwitch } from './ModeSwitch'
import type { Mode } from './ModeSwitch'
import { shortcut } from './keys'
import { YarnIcon } from './YarnIcon'

interface Props {
  projectName: string
  onProjectName: (name: string) => void
  mode: Mode
  onMode: (mode: Mode) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  onTemplates: () => void
  onYarn: () => void
  yarnSummary: string // "worsted acrylic · 3.75 mm"
  onExport: () => void
  exporting: boolean
  saveStatus: 'saved' | 'unsaved' | 'new' // saved to My patterns / changed since / never saved and unchanged
  saving: boolean
  onSave: () => void
  onMyPatterns: () => void
  onLibraryPage: boolean
}

const STATUS = {
  saved: { text: 'Saved ✓', tip: 'Saved to My patterns' },
  unsaved: { text: 'Unsaved changes', tip: 'Kept in this browser as a backup. Press Save to keep them in My patterns.' },
  new: { text: 'Not saved yet', tip: 'Press Save to keep this design in My patterns' },
}

export function TopBar({ projectName, onProjectName, mode, onMode, canUndo, canRedo, onUndo, onRedo,
  onTemplates, onYarn, yarnSummary, onExport, exporting, saveStatus, saving, onSave, onMyPatterns, onLibraryPage }: Props) {
  const status = STATUS[saveStatus]
  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="brand">
          <Logo />
          <span className="brand-name">Crochet Pattern Builder</span>
        </span>
        <label className="project-name" data-tip="Rename your project">
          <span className="sr-only">Project name</span>
          <input value={projectName} onChange={(e) => onProjectName(e.target.value)} placeholder="Untitled project"
            spellCheck={false} />
        </label>
        <span className={`saved saved-${saveStatus}`} title={status.tip} role="status">
          {saveStatus === 'saved' ? <CloudCheck size={16} aria-hidden="true" /> : <span className="saved-dot" aria-hidden="true" />}
          <span>{saving ? 'Saving…' : status.text}</span>
        </span>
      </div>

      <ModeSwitch mode={onLibraryPage ? null : mode} onMode={onMode} variant="segmented" />

      <div className="topbar-right">
        <IconButton icon={Undo2} label="Undo" shortcut={shortcut('Z')} onClick={onUndo} disabled={!canUndo} />
        <IconButton icon={Redo2} label="Redo" shortcut={shortcut('Z', { shift: true })} onClick={onRedo} disabled={!canRedo} />
        <span className="topbar-divider" aria-hidden="true" />
        <IconButton icon={Save} label={saving ? 'Saving…' : 'Save'} showLabel className="hide-narrow-label label-wide-only"
          shortcut={shortcut('S')} onClick={onSave} disabled={saving} />
        <IconButton icon={FolderHeart} label="My patterns" showLabel className={`hide-narrow-label label-wide-only ${onLibraryPage ? 'on' : ''}`}
          onClick={onMyPatterns} aria-pressed={onLibraryPage} data-tip="My patterns" />
        <IconButton icon={LayoutTemplate} label="Templates" showLabel className="hide-narrow-label label-wide-only" onClick={onTemplates}
          data-tip="Templates" />
        <IconButton icon={YarnIcon} label="Yarn & hook" showLabel className="hide-narrow-label label-wide-only" onClick={onYarn}
          data-tip={yarnSummary} />
        <IconButton icon={Download} label={exporting ? 'Exporting…' : 'Export pattern'} showLabel variant="primary"
          className="hide-narrow-label" shortcut={shortcut('P')} onClick={onExport} disabled={exporting} />
      </div>
    </header>
  )
}
