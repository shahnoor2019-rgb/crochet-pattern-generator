import { useEffect, useRef, useState } from 'react'
import { CloudCheck, Download, Ellipsis, FilePlus2, FolderHeart, LayoutTemplate, Redo2, Save, Undo2 } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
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
  onNewProject: () => void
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

interface MenuItem { icon: LucideIcon; label: string; hint?: string; onClick: () => void; disabled?: boolean }

// Phones: the "⋯" menu holds every top-bar action that doesn't fit
function MoreMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey, true)
    // the first item takes focus, so the menu works from a keyboard or screen reader too
    ref.current?.querySelector<HTMLButtonElement>('[role=menuitem]')?.focus()
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open])
  return (
    <div className="more-menu phone-only" ref={ref}>
      <IconButton icon={Ellipsis} label="More" aria-haspopup="menu" aria-expanded={open} className={open ? 'on' : ''}
        onClick={() => setOpen((o) => !o)} />
      {open && (
        <div className="menu" role="menu" aria-label="More">
          {items.map(({ icon: Icon, label, hint, onClick, disabled }) => (
            <button key={label} type="button" role="menuitem" className="menu-item" disabled={disabled}
              onClick={() => { setOpen(false); onClick() }}>
              <Icon size={20} aria-hidden="true" />
              <span className="menu-label">{label}</span>
              {hint && <span className="menu-hint">{hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function TopBar({ projectName, onProjectName, mode, onMode, canUndo, canRedo, onUndo, onRedo,
  onTemplates, onNewProject, onYarn, yarnSummary, onExport, exporting, saveStatus, saving, onSave, onMyPatterns,
  onLibraryPage }: Props) {
  const status = STATUS[saveStatus]
  const menu: MenuItem[] = [
    { icon: FilePlus2, label: 'New project', hint: 'Pick a template or a blank canvas', onClick: onNewProject },
    { icon: LayoutTemplate, label: 'Templates', onClick: onTemplates },
    { icon: FolderHeart, label: 'My patterns', onClick: onMyPatterns },
    { icon: YarnIcon, label: 'Yarn & hook', hint: yarnSummary, onClick: onYarn },
    { icon: Download, label: exporting ? 'Exporting…' : 'Export pattern', onClick: onExport, disabled: exporting },
    { icon: Save, label: saving ? 'Saving…' : 'Save', hint: status.text, onClick: onSave, disabled: saving },
  ]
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
        <IconButton icon={Save} label={saving ? 'Saving…' : 'Save'} showLabel className="hide-narrow-label label-wide-only desk-only"
          shortcut={shortcut('S')} onClick={onSave} disabled={saving} />
        <IconButton icon={FolderHeart} label="My patterns" showLabel
          className={`hide-narrow-label label-wide-only desk-only ${onLibraryPage ? 'on' : ''}`}
          onClick={onMyPatterns} aria-pressed={onLibraryPage} data-tip="My patterns" />
        <IconButton icon={LayoutTemplate} label="Templates" showLabel className="hide-narrow-label label-wide-only desk-only"
          onClick={onTemplates} data-tip="Templates" />
        <IconButton icon={YarnIcon} label="Yarn & hook" showLabel className="hide-narrow-label label-wide-only desk-only"
          onClick={onYarn} data-tip={yarnSummary} />
        <IconButton icon={Download} label={exporting ? 'Exporting…' : 'Export pattern'} showLabel variant="primary"
          className="hide-narrow-label desk-only" shortcut={shortcut('P')} onClick={onExport} disabled={exporting} />
        <MoreMenu items={menu} />
      </div>
    </header>
  )
}
