import type { ShapeType } from './types'

interface Props {
  type: ShapeType
  cx: number
  cy: number
  width: number
  height: number
  color: string
  stroke: number
}

export function ShapeGraphic({ type, cx, cy, width: w, height: h, color, stroke }: Props) {
  const outline = { stroke: '#3b2f2f', strokeWidth: stroke, strokeOpacity: 0.6 }
  const faint = { stroke: '#3b2f2f', strokeOpacity: 0.25, strokeWidth: stroke }
  const left = cx - w / 2
  const right = cx + w / 2
  const top = cy - h / 2
  const bottom = cy + h / 2
  const ry = Math.min(w * 0.18, h * 0.25)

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