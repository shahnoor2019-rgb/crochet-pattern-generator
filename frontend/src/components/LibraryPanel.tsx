import type { CSSProperties } from 'react'
import { PanelLeftClose, PenLine, X } from 'lucide-react'
import { ShapeGraphic } from '../ShapeGraphic'
import { CATEGORIES, KINDS, PRESETS } from '../library'
import type { Category, Preset } from '../library'
import { IconButton } from './IconButton'

// Each category gets one of the pastel accents
export const CATEGORY_ACCENT: Record<Category, string> = {
  basic: 'var(--blue)', heads: 'var(--peach)', face: 'var(--butter)', ears: 'var(--lavender)', limbs: 'var(--mint)',
}
const SHORT: Record<Category, string> = { basic: 'Basic', heads: 'Bodies', face: 'Face', ears: 'Ears', limbs: 'Limbs' }

interface Props {
  category: Category
  onCategory: (category: Category) => void
  onAdd: (preset: Preset) => void
  onDrawCustom: () => void
  onCollapse: () => void // desktop: fold the panel away; phone: close the sheet
  sheet: boolean
}

export function LibraryPanel({ category, onCategory, onAdd, onDrawCustom, onCollapse, sheet }: Props) {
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
      </div>

      <div className="panel-scroll">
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
      </div>
    </>
  )
}
