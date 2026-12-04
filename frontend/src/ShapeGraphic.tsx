import { customPath, DEFAULT_PROFILE } from './customShape'
import { profilePath, shade } from './library'
import type { Look } from './library'
import type { CustomProfile, ShapeType } from './types'

interface Props {
  type: ShapeType
  look?: Look
  profile?: CustomProfile // drawn custom shapes
  cx: number
  cy: number
  width: number
  height: number
  color: string
  stroke: number
}

export function ShapeGraphic({ type, look = 'shape', profile, cx, cy, width: w, height: h, color, stroke }: Props) {
  const outline = { stroke: '#3b2f2f', strokeWidth: stroke, strokeOpacity: 0.6 }
  const faint = { stroke: '#3b2f2f', strokeOpacity: 0.25, strokeWidth: stroke }
  const left = cx - w / 2
  const right = cx + w / 2
  const top = cy - h / 2
  const bottom = cy + h / 2
  const ry = Math.min(w * 0.18, h * 0.25)
  const glint = (x: number, y: number, r: number) => <circle cx={x} cy={y} r={r} fill="white" fillOpacity={0.9} />
  const sheen = (rx: number, rY: number) => (
    <ellipse cx={cx - w * 0.18} cy={cy - h * 0.2} rx={rx} ry={rY} fill="white" fillOpacity={0.4} />
  )

  // ---------- Library parts ----------
  switch (look) {
    case 'custom':
      return (
        <g>
          <path d={customPath(profile ?? DEFAULT_PROFILE, cx, cy, w, h)} fill={color} {...outline} />
          <line x1={cx} y1={top} x2={cx} y2={bottom} {...faint} strokeDasharray={`${stroke * 3} ${stroke * 3}`} />
        </g>
      )
    case 'egg':
    case 'pear':
      return (
        <g>
          <path d={profilePath(look, cx, cy, w, h)} fill={color} {...outline} />
          {sheen(w * 0.12, h * 0.08)}
        </g>
      )
    case 'snout':
    case 'muzzle':
      return (
        <g>
          <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
          <ellipse cx={cx} cy={cy} rx={w * 0.3} ry={h * 0.3} fill="none" {...faint} />
          <ellipse cx={cx - w * 0.14} cy={cy - h * 0.18} rx={w * 0.14} ry={h * 0.1} fill="white" fillOpacity={0.45} />
        </g>
      )
    case 'beak':
      // a rounded triangle pointing down, split into upper and lower halves
      return (
        <g>
          <path d={`M ${left} ${top + h * 0.1} Q ${cx} ${top - h * 0.12} ${right} ${top + h * 0.1}
            Q ${cx + w * 0.12} ${bottom - h * 0.05} ${cx} ${bottom}
            Q ${cx - w * 0.12} ${bottom - h * 0.05} ${left} ${top + h * 0.1} Z`}
            fill={color} {...outline} />
          <path d={`M ${left + w * 0.08} ${top + h * 0.2} Q ${cx} ${cy + h * 0.05} ${right - w * 0.08} ${top + h * 0.2}`}
            fill="none" {...faint} />
        </g>
      )
    case 'nose':
      return (
        <g>
          <path d={`M ${left} ${top + h * 0.2} Q ${left} ${top} ${cx} ${top} Q ${right} ${top} ${right} ${top + h * 0.2}
            Q ${right - w * 0.1} ${bottom} ${cx} ${bottom} Q ${left + w * 0.1} ${bottom} ${left} ${top + h * 0.2} Z`}
            fill={color} {...outline} />
          <ellipse cx={cx - w * 0.15} cy={top + h * 0.28} rx={w * 0.14} ry={h * 0.1} fill="white" fillOpacity={0.55} />
        </g>
      )
    case 'safetyEye':
      return (
        <g>
          <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
          {glint(cx - w * 0.17, cy - h * 0.17, Math.min(w, h) * 0.16)}
        </g>
      )
    case 'roundEye':
    case 'ovalEye':
      return (
        <g>
          <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
          <ellipse cx={cx} cy={cy} rx={w * 0.28} ry={h * 0.28} fill="none" stroke="white" strokeOpacity={0.2}
            strokeWidth={stroke} />
          {glint(cx - w * 0.15, cy - h * 0.18, Math.min(w, h) * 0.12)}
        </g>
      )
    case 'sleepyEye': {
      // an embroidered curve with lashes; the clear box behind it makes it easy to grab
      const line = Math.max(stroke * 2.5, h * 0.25)
      return (
        <g>
          <rect x={left} y={top} width={w} height={h} fill="transparent" />
          <path d={`M ${left} ${top + h * 0.2} Q ${cx} ${bottom + h * 0.2} ${right} ${top + h * 0.2}`}
            fill="none" stroke={color} strokeWidth={line} strokeLinecap="round" />
          {[-0.25, 0, 0.25].map((f) => (
            <line key={f} x1={cx + f * w} y1={cy + h * 0.2} x2={cx + f * w * 1.3} y2={bottom + h * 0.35}
              stroke={color} strokeWidth={line * 0.6} strokeLinecap="round" />
          ))}
        </g>
      )
    }
    case 'roundEar':
      return (
        <g>
          <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
          <ellipse cx={cx} cy={cy + h * 0.06} rx={w * 0.3} ry={h * 0.3} fill={shade(color, -0.12)} />
        </g>
      )
    case 'flatEar':
      // a circle folded in half: a half circle with the fold along the bottom
      return (
        <g>
          <path d={`M ${left} ${bottom} A ${w / 2} ${h} 0 0 1 ${right} ${bottom} Z`} fill={color} {...outline} />
          <path d={`M ${cx - w * 0.3} ${bottom} A ${w * 0.3} ${h * 0.6} 0 0 1 ${cx + w * 0.3} ${bottom}`}
            fill="none" {...faint} />
          <line x1={left} y1={bottom} x2={right} y2={bottom} {...outline} strokeWidth={stroke * 1.6} />
        </g>
      )
    case 'pointyEar':
      return (
        <g>
          <path d={`M ${cx} ${top} L ${left} ${bottom - ry} A ${w / 2} ${ry} 0 0 0 ${right} ${bottom - ry} Z`}
            fill={color} {...outline} />
          <path d={`M ${cx} ${top + h * 0.25} L ${cx - w * 0.25} ${bottom - ry} L ${cx + w * 0.25} ${bottom - ry} Z`}
            fill={shade(color, -0.12)} />
        </g>
      )
    case 'floppyEar':
      return (
        <g>
          <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
          <ellipse cx={cx} cy={cy + h * 0.05} rx={w * 0.28} ry={h * 0.36} fill={shade(color, -0.1)} />
        </g>
      )
    case 'limb': {
      // a tube with a rounded end at the bottom and the open edge at the top
      const r = w / 2
      return (
        <g>
          <path d={`M ${left} ${top} L ${left} ${bottom - r} A ${r} ${r} 0 0 0 ${right} ${bottom - r} L ${right} ${top} Z`}
            fill={color} {...outline} />
          <line x1={left} y1={top + h * 0.06} x2={right} y2={top + h * 0.06} {...faint} />
        </g>
      )
    }
    case 'paw':
      return (
        <g>
          <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
          <ellipse cx={cx} cy={cy + h * 0.15} rx={w * 0.2} ry={h * 0.16} fill={shade(color, -0.25)} />
          {[-0.24, 0, 0.24].map((f) => (
            <circle key={f} cx={cx + f * w} cy={cy - h * (f === 0 ? 0.24 : 0.17)} r={Math.min(w, h) * 0.09}
              fill={shade(color, -0.25)} />
          ))}
        </g>
      )
    case 'wing':
      return (
        <g>
          <path d={profilePath('wing', cx, cy, w, h)} fill={color} {...outline} />
          {[-0.18, 0.18].map((f) => (
            <path key={f} d={`M ${cx + f * w} ${bottom - h * 0.12} Q ${cx + f * w * 1.2} ${cy} ${cx + f * w * 0.3} ${top + h * 0.25}`}
              fill="none" {...faint} />
          ))}
        </g>
      )
    case 'tail':
      return (
        <g>
          <path d={profilePath('tail', cx, cy, w, h)} fill={color} {...outline} />
          {sheen(w * 0.1, h * 0.08)}
        </g>
      )
  }

  // ---------- Basic shapes ----------
  if (type === 'sphere' || type === 'oval') {
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
        <ellipse cx={cx - w * 0.18} cy={cy - h * 0.2} rx={w * 0.14} ry={h * 0.09} fill="white" fillOpacity={0.45} />
      </g>
    )
  }

  if (type === 'halfSphere') {
    const dome = `M ${left} ${bottom} A ${w / 2} ${h} 0 0 1 ${right} ${bottom} Z`
    return (
      <g>
        <path d={dome} fill={color} {...outline} />
        <ellipse cx={cx - w * 0.18} cy={cy - h * 0.05} rx={w * 0.12} ry={h * 0.14} fill="white" fillOpacity={0.45} />
      </g>
    )
  }

  if (type === 'circle') {
    return (
      <g>
        <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={color} {...outline} />
        <ellipse cx={cx} cy={cy} rx={w / 3} ry={h / 3} fill="none" {...faint} />
        <ellipse cx={cx} cy={cy} rx={w / 6} ry={h / 6} fill="none" {...faint} />
      </g>
    )
  }

  if (type === 'rectangle') {
    const rowLines = [1, 2, 3, 4, 5].map((i) => top + (h * i) / 6)
    return (
      <g>
        <rect x={left} y={top} width={w} height={h} rx={Math.min(w, h) * 0.05} fill={color} {...outline} />
        {rowLines.map((y) => <line key={y} x1={left} y1={y} x2={right} y2={y} {...faint} />)}
      </g>
    )
  }

  if (type === 'cylinder') {
    const body = `M ${left} ${top + ry} L ${left} ${bottom - ry}
      A ${w / 2} ${ry} 0 0 0 ${right} ${bottom - ry}
      L ${right} ${top + ry}
      A ${w / 2} ${ry} 0 0 0 ${left} ${top + ry} Z`
    return (
      <g>
        <path d={body} fill={color} {...outline} />
        <ellipse cx={cx} cy={top + ry} rx={w / 2} ry={ry} fill={color} {...outline} />
        <ellipse cx={cx} cy={top + ry} rx={w / 2} ry={ry} fill="white" fillOpacity={0.35} />
      </g>
    )
  }

  // cone: tip at the top, rounded base at the bottom
  const cone = `M ${cx} ${top} L ${left} ${bottom - ry}
    A ${w / 2} ${ry} 0 0 0 ${right} ${bottom - ry} Z`
  return <path d={cone} fill={color} {...outline} />
}
