import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Dialog } from './Dialog'

// "Delete Bear?" with Cancel and a red confirm button
export function ConfirmDialog({ title, children, confirm, danger = true, onConfirm, onClose }: {
  title: string
  children: ReactNode
  confirm: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="form">
        <div>{children}</div>
        <div className="form-actions">
          <button type="button" className="btn btn-soft" onClick={onClose}>Cancel</button>
          <button type="button" className={`btn ${danger ? 'btn-danger-solid' : 'btn-primary'}`} autoFocus
            onClick={() => { onConfirm(); onClose() }}>{confirm}</button>
        </div>
      </div>
    </Dialog>
  )
}

// A new name for a saved design or shape
export function RenameDialog({ title, initial, onRename, onClose }: {
  title: string
  initial: string
  onRename: (name: string) => Promise<void>
  onClose: () => void
}) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Give it a name.'); return }
    setBusy(true)
    try {
      await onRename(name.trim())
      onClose()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus
            onFocus={(e) => e.target.select()} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-soft" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>Rename</button>
        </div>
      </form>
    </Dialog>
  )
}
