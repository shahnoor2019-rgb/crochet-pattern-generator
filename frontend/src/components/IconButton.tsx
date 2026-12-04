import type { ButtonHTMLAttributes } from 'react'
import type { LucideIcon } from 'lucide-react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string            // read out by screen readers, and the tooltip
  shortcut?: string        // added to the tooltip, e.g. "⌘Z"
  showLabel?: boolean      // show the label next to the icon
  variant?: 'ghost' | 'soft' | 'primary' | 'danger'
  tipSide?: 'down' | 'up'
}

// A button with an icon, a tooltip and (optionally) its label
export function IconButton({ icon: Icon, label, shortcut, showLabel = false, variant = 'ghost', tipSide = 'down',
  className = '', ...rest }: Props) {
  const tip = shortcut ? `${label} (${shortcut})` : label
  return (
    <button type="button" className={`btn btn-${variant} ${showLabel ? '' : 'btn-icon'} ${className}`}
      aria-label={showLabel ? undefined : label} data-tip={showLabel && !shortcut ? undefined : tip}
      data-tip-side={tipSide} {...rest}>
      <Icon size={18} strokeWidth={2} aria-hidden="true" />
      {showLabel && <span>{label}</span>}
    </button>
  )
}
