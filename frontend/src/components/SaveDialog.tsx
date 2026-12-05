import { useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import type { SaveDetails } from '../useSavedDesign'
import { Dialog } from './Dialog'

const MAX_TAGS = 15

// Tags typed as "bear, baby gift": lowercased, trimmed, no repeats
export function parseTags(text: string): string[] {
  return [...new Set(text.split(',').map((t) => t.trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean))]
}

interface Props {
  initial: SaveDetails
  onSave: (details: SaveDetails) => Promise<void>
  onClose: () => void
}

// The first save of a design: its name, a description and tags for finding it later
export function SaveDialog({ initial, onSave, onClose }: Props) {
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [tags, setTags] = useState(initial.tags)
  const [tagText, setTagText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const addTags = (text: string) => {
    const next = [...new Set([...tags, ...parseTags(text)])].slice(0, MAX_TAGS)
    setTags(next)
    setTagText('')
  }
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Enter' || e.key === ',') && tagText.trim()) { e.preventDefault(); addTags(tagText) }
    else if (e.key === 'Backspace' && !tagText && tags.length) setTags(tags.slice(0, -1))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) { setError('Give it a name.'); return }
    setBusy(true)
    setError('')
    try {
      await onSave({ title: title.trim(), description: description.trim(), tags: [...new Set([...tags, ...parseTags(tagText)])] })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog title="Save to My patterns" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span>Name</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus required />
        </label>
        <label className="field">
          <span>Description <em className="muted">(optional)</em></span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={3}
            placeholder="What it is, who it's for, which yarn you used…" />
        </label>
        <div className="field">
          <label htmlFor="save-tags">Tags <em className="muted">(optional, press Enter or comma after each)</em></label>
          <div className="tag-input">
            {tags.map((t) => (
              <span key={t} className="tag">
                {t}
                <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}>
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
            <input id="save-tags" value={tagText} onChange={(e) => setTagText(e.target.value)} onKeyDown={onTagKey}
              onBlur={() => tagText.trim() && addTags(tagText)} maxLength={30}
              placeholder={tags.length ? '' : 'bear, gift, beginner'} disabled={tags.length >= MAX_TAGS} />
          </div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="button" className="btn btn-soft" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Dialog>
  )
}
