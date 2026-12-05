import { BookOpen, PencilRuler, Repeat } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type Mode = 'design' | 'pattern' | 'crochet'

export const MODES: { id: Mode; label: string; icon: LucideIcon; key: string }[] = [
  { id: 'design', label: 'Design', icon: PencilRuler, key: '1' },
  { id: 'pattern', label: 'Pattern', icon: BookOpen, key: '2' },
  { id: 'crochet', label: 'Crochet', icon: Repeat, key: '3' },
]

interface Props {
  mode: Mode | null // null: none is on (the My patterns page)
  onMode: (mode: Mode) => void
  variant: 'segmented' | 'tabbar'
}

// Design | Pattern | Crochet: a segmented control in the top bar, a bottom tab bar on phones
export function ModeSwitch({ mode, onMode, variant }: Props) {
  return (
    <nav className={variant === 'segmented' ? 'mode-switch' : 'tabbar'} aria-label="Mode">
      {MODES.map(({ id, label, icon: Icon, key }) => (
        <button key={id} type="button" className={mode === id ? 'on' : ''} aria-current={mode === id ? 'page' : undefined}
          onClick={() => onMode(id)} data-tip={variant === 'segmented' ? `${label} (${key})` : undefined}>
          <Icon size={variant === 'tabbar' ? 22 : 16} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
}
