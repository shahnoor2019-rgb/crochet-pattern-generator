import { PartsDrawing } from './thumbnail'
import { TEMPLATES } from './templates'
import type { Template } from './templates'

interface Props {
  onPick: (template: Template | null) => void // null = a blank canvas
}

export function TemplatePicker({ onPick }: Props) {
  return (
    <div className="templates">
      <button className="shape-button" onClick={() => onPick(null)} title="Start with an empty canvas">
        <svg viewBox="0 0 1 1" width="64" height="64" aria-hidden="true">
          <rect x={0.15} y={0.15} width={0.7} height={0.7} rx={0.06} fill="#fffdfb" stroke="#d9cbc0" strokeWidth={0.03}
            strokeDasharray="0.06 0.05" />
        </svg>
        <span>Blank canvas</span>
      </button>
      {TEMPLATES.map((template) => (
        <button key={template.id} className="shape-button" onClick={() => onPick(template)} title={template.description}>
          <PartsDrawing parts={template.parts} />
          <span>{template.name}</span>
        </button>
      ))}
    </div>
  )
}
