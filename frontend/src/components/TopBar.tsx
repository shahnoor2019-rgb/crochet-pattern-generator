import { CloudCheck, Download, LayoutTemplate, Redo2, Undo2 } from 'lucide-react'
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
}

export function TopBar({ projectName, onProjectName, mode, onMode, canUndo, canRedo, onUndo, onRedo,
  onTemplates, onYarn, yarnSummary, onExport, exporting }: Props) {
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
        <span className="saved" title="Your work is saved in this browser as you go">
          <CloudCheck size={16} aria-hidden="true" /> <span>Saved</span>
        </span>
      </div>

      <ModeSwitch mode={mode} onMode={onMode} variant="segmented" />

      <div className="topbar-right">
        <IconButton icon={Undo2} label="Undo" shortcut={shortcut('Z')} onClick={onUndo} disabled={!canUndo} />
        <IconButton icon={Redo2} label="Redo" shortcut={shortcut('Z', { shift: true })} onClick={onRedo} disabled={!canRedo} />
        <span className="topbar-divider" aria-hidden="true" />
        <IconButton icon={LayoutTemplate} label="Templates" showLabel className="hide-narrow-label" onClick={onTemplates} />
        <IconButton icon={YarnIcon} label="Yarn & hook" showLabel className="hide-narrow-label" onClick={onYarn}
          data-tip={yarnSummary} />
        <IconButton icon={Download} label={exporting ? 'Exporting…' : 'Export pattern'} showLabel variant="primary"
          className="hide-narrow-label" shortcut={shortcut('P')} onClick={onExport} disabled={exporting} />
      </div>
    </header>
  )
}
