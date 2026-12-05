import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}

// A dialog over the workspace; on phones it slides up from the bottom as a sheet
export function Dialog({ title, onClose, children, wide = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    // focus the dialog, unless a field in it already took focus (autoFocus)
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="dialog-backdrop" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} tabIndex={-1} className={`dialog ${wide ? 'dialog-wide' : ''}`} role="dialog" aria-modal="true"
        aria-label={title}>
        <header className="dialog-head">
          <h2>{title}</h2>
          <IconButton icon={X} label="Close" shortcut="Esc" onClick={onClose} />
        </header>
        <div className="dialog-body">{children}</div>
      </div>
    </div>
  )
}
