import { ShapeGraphic } from './ShapeGraphic'
import { kindInfo } from './library'
import { TEMPLATES } from './templates'
import type { Template } from './templates'

interface Props {
  onPick: (template: Template | null) => void // null = a blank canvas
}

// A small drawing of the template, made from its own parts
function Thumbnail({ template }: { template: Template }) {
  const xs = template.parts.flatMap((p) => [p.x - Math.max(p.width, p.height) / 2, p.x + Math.max(p.width, p.height) / 2])
  const ys = template.parts.flatMap((p) => [p.y - Math.max(p.width, p.height) / 2, p.y + Math.max(p.width, p.height) / 2])
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  const span = Math.max(Math.max(...xs) - left, Math.max(...ys) - top)
  const pad = span * 0.04
  return (
    <svg viewBox={`${left - pad} ${top - pad} ${span + 2 * pad} ${span + 2 * pad}`} width="64" height="64" aria-hidden="true">
      {template.parts.map((p) => (
        <g key={p.id} transform={`rotate(${p.rotation} ${p.x} ${p.y})`}>
          <ShapeGraphic type={p.type} look={kindInfo(p).look} profile={p.profile} cx={p.x} cy={p.y}
            width={p.width} height={p.height} color={p.color} stroke={span * 0.012} />
        </g>
      ))}
    </svg>
  )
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
          <Thumbnail template={template} />
          <span>{template.name}</span>
        </button>
      ))}
    </div>
  )
}
