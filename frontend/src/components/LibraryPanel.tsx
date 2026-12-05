import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { Download, PanelLeftClose, PencilLine, PenLine, RefreshCw, Shapes, SquarePen, Trash2, Upload, X } from 'lucide-react'
import { ShapeGraphic } from '../ShapeGraphic'
import { CATEGORIES, KINDS, PRESETS } from '../library'
import type { Category, Preset } from '../library'
import type { SavedShape } from '../libraryApi'
import type { CustomShapeDraft } from '../ProfileEditor'
import { ShapeDrawing } from '../thumbnail'
import { draftOf } from '../useShapeLibrary'
import type { ShapeLibrary } from '../useShapeLibrary'
import { ConfirmDialog, RenameDialog } from './AskDialog'
import { IconButton } from './IconButton'

// Each category gets one of the pastel accents
export const CATEGORY_ACCENT: Record<Category, string> = {
  basic: 'var(--blue)', heads: 'var(--peach)', face: 'var(--butter)', ears: 'var(--lavender)', limbs: 'var(--mint)',
}
const SHORT: Record<Category, string> = { basic: 'Basic', heads: 'Bodies', face: 'Face', ears: 'Ears', limbs: 'Limbs' }
const MINE_ACCENT = 'var(--primary)'

// The library's tabs: the part categories, then your own saved shapes
export type LibraryTab = Category | 'mine'

interface Props {
  category: LibraryTab
  onCategory: (category: LibraryTab) => void
  onAdd: (preset: Preset) => void
  onDrawCustom: () => void
  onCollapse: () => void // desktop: fold the panel away; phone: close the sheet
  sheet: boolean
  shapes: ShapeLibrary
  onAddShape: (draft: CustomShapeDraft) => void
  onEditShape: (shape: SavedShape, draft: CustomShapeDraft) => void
}

export function LibraryPanel({ category, onCategory, onAdd, onDrawCustom, onCollapse, sheet, shapes, onAddShape,
  onEditShape }: Props) {
  return (
    <>
      <header className="panel-head">
        <h2>Parts</h2>
        <IconButton icon={sheet ? X : PanelLeftClose} label={sheet ? 'Close' : 'Hide parts'} onClick={onCollapse} />
      </header>

      <div className="cat-tabs" role="tablist" aria-label="Part categories">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" role="tab" aria-selected={category === c.id} title={c.label}
            className={category === c.id ? 'on' : ''} style={{ '--accent': CATEGORY_ACCENT[c.id] } as CSSProperties}
            onClick={() => onCategory(c.id)}>
            {SHORT[c.id]}
          </button>
        ))}
        <button type="button" role="tab" aria-selected={category === 'mine'} title="Shapes you've saved"
          className={category === 'mine' ? 'on' : ''} style={{ '--accent': MINE_ACCENT } as CSSProperties}
          onClick={() => onCategory('mine')}>
          My shapes
        </button>
      </div>

      <div className="panel-scroll">
        {category === 'mine' ? (
          <MyShapes shapes={shapes} onAdd={onAddShape} onEdit={onEditShape} onDraw={onDrawCustom} />
        ) : (
        <div className="tiles" role="tabpanel" style={{ '--accent': CATEGORY_ACCENT[category] } as CSSProperties}>
          {PRESETS.filter((p) => p.category === category).map((preset) => {
            const k = 0.78 / Math.max(preset.width, preset.height)
            return (
              <button key={preset.id} type="button" className="tile" onClick={() => onAdd(preset)}
                data-tip={`Add ${preset.label.toLowerCase()}`}>
                <svg viewBox="0 0 1 1" aria-hidden="true">
                  <ShapeGraphic type={preset.type} look={KINDS[preset.kind].look} cx={0.5} cy={0.5}
                    width={preset.width * k} height={preset.height * k} color={preset.color} stroke={0.025} />
                </svg>
                <span>{preset.label}</span>
              </button>
            )
          })}
          <button type="button" className="tile tile-draw" onClick={onDrawCustom} data-tip="Draw a side outline">
            <PenLine size={28} aria-hidden="true" />
            <span>Draw your own</span>
          </button>
        </div>
        )}
      </div>
    </>
  )
}

// Your saved custom shapes: click one to add it; edit, rename, export or delete it
function MyShapes({ shapes, onAdd, onEdit, onDraw }: {
  shapes: ShapeLibrary
  onAdd: (draft: CustomShapeDraft) => void
  onEdit: (shape: SavedShape, draft: CustomShapeDraft) => void
  onDraw: () => void
}) {
  const [renaming, setRenaming] = useState<SavedShape | null>(null)
  const [deleting, setDeleting] = useState<SavedShape | null>(null)
  const { loaded, loading, refresh } = shapes
  useEffect(() => { if (!loaded && !loading) void refresh() }, [loaded, loading, refresh])

  if (shapes.error && !loaded) {
    return (
      <div className="mine-empty" role="tabpanel">
        <p>Couldn't load your shapes.</p>
        <p className="muted small">{shapes.error}</p>
        <IconButton icon={RefreshCw} label="Try again" showLabel variant="soft" onClick={() => void refresh()} />
      </div>
    )
  }

  return (
    <div role="tabpanel" style={{ '--accent': MINE_ACCENT } as CSSProperties}>
      <div className="mine-tools">
        <IconButton icon={Upload} label="Import" showLabel variant="soft" onClick={() => void shapes.importFile()}
          data-tip="Add a .crochet.json shape file" />
      </div>
      {loaded && shapes.items.length === 0 ? (
        <div className="mine-empty">
          <Shapes className="empty-icon" size={32} aria-hidden="true" />
          <p>No saved shapes yet.</p>
          <p className="muted small">Draw your own shape and press <b>Save to My shapes</b> to reuse it in any design.</p>
          <IconButton icon={PenLine} label="Draw your own" showLabel variant="primary" onClick={onDraw} />
        </div>
      ) : (
        <div className="tiles">
          {!loaded && <p className="muted small">Loading…</p>}
          {shapes.items.map((shape) => {
            const draft = draftOf(shape)
            return (
              <div key={shape.id} className="tile tile-mine">
                <button type="button" className="tile-add" disabled={!draft} onClick={() => draft && onAdd(draft)}
                  data-tip={draft ? `Add ${shape.title}` : "This shape can't be read"}>
                  {draft ? <ShapeDrawing shape={draft} /> : <svg viewBox="0 0 1 1" aria-hidden="true" />}
                  <span>{shape.title}</span>
                </button>
                <div className="tile-actions">
                  <IconButton icon={SquarePen} label="Edit shape" tipSide="up" disabled={!draft}
                    onClick={() => draft && onEdit(shape, draft)} />
                  <IconButton icon={PencilLine} label="Rename" tipSide="up" onClick={() => setRenaming(shape)} />
                  <IconButton icon={Download} label="Export as a file" tipSide="up" onClick={() => shapes.exportShape(shape)} />
                  <IconButton icon={Trash2} label="Delete" tipSide="up" className="danger-hover" onClick={() => setDeleting(shape)} />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {renaming && (
        <RenameDialog title="Rename shape" initial={renaming.title} onClose={() => setRenaming(null)}
          onRename={(name) => shapes.rename(renaming.id, name)} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete shape?" confirm="Delete" onClose={() => setDeleting(null)}
          onConfirm={() => void shapes.remove(deleting)}>
          <p>“{deleting.title}” will be deleted from My shapes. Parts made from it stay in your designs.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
