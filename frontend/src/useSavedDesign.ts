import { useEffect, useMemo, useState } from 'react'
import { DESIGN_SCHEMA, FileError, readDesign } from './designFile'
import type { DesignData, ProjectState } from './designFile'
import { designs, LibraryError } from './libraryApi'
import type { DesignInput, SavedDesign } from './libraryApi'
import { designThumbnail } from './thumbnail'
import { useStoredState } from './useStoredState'
import { designSize } from './yarn'

// Saving the project to "My patterns" on the backend. The browser autosave (useStoredState) keeps
// going underneath as a backup: this tracks which saved design is open and whether the project
// has changed since it was last saved.

export interface SaveDetails { title: string; description: string; tags: string[] }

interface Options {
  title: string
  setTitle: (title: string) => void
  state: ProjectState
  loadState: (state: ProjectState) => void
  notify: (text: string) => void
}

// Read before anything is autosaved: true the very first time the app opens in this browser
function isFirstVisit() {
  try {
    return localStorage.getItem('crochet.v2.parts') === null
  } catch {
    return false
  }
}

export function useSavedDesign({ title, setTitle, state, loadState, notify }: Options) {
  const [savedId, setSavedId] = useStoredState<string | null>('crochet.v2.savedId', null)
  const [description, setDescription] = useStoredState('crochet.v2.description', '')
  const [tags, setTags] = useStoredState<string[]>('crochet.v2.tags', [])
  // What the project looked like when it was saved (or started), to tell when it has changed
  const [savedAs, setSavedAs] = useStoredState<string | null>('crochet.v2.savedFingerprint', null)
  const [firstVisit] = useState(isFirstVisit)

  const current = useMemo(() => JSON.stringify([title.trim(), description, tags, state]), [title, description, tags, state])

  // After opening, starting or loading something, the project as it then is counts as unchanged
  const [markClean, setMarkClean] = useState(firstVisit && savedAs === null)
  useEffect(() => {
    if (!markClean) return
    setSavedAs(current)
    setMarkClean(false)
  }, [markClean, current, setSavedAs])

  const dirty = !markClean && (savedAs === null ? state.parts.length > 0 : current !== savedAs)

  // Closed with unsaved changes last time: offer to keep them or go back
  const [restoreOffer, setRestoreOffer] = useState(dirty && state.parts.length > 0)

  // Warn before leaving with unsaved changes (the autosave still keeps them in this browser)
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false) // the first save asks for a name, description and tags

  async function input(details: SaveDetails, snapshot: ProjectState): Promise<DesignInput> {
    const height = designSize(snapshot.parts).height
    return {
      ...details,
      data: { schemaVersion: DESIGN_SCHEMA, project: snapshot } satisfies DesignData,
      thumbnail: await designThumbnail(snapshot.parts),
      finishedHeight: height > 0 ? Math.round(height * 100) / 100 : null,
    }
  }

  // The server tidies names and tags; take its version, and remember what was saved
  function saved(design: SavedDesign, snapshot: ProjectState) {
    setSavedId(design.id)
    setTitle(design.title)
    setDescription(design.description)
    setTags(design.tags)
    setSavedAs(JSON.stringify([design.title, design.description, design.tags, snapshot]))
  }

  // Save, or ask for the details first if it has never been saved. Throws on failure when asked.
  async function save() {
    if (saving) return
    if (!savedId) {
      setAsking(true)
      return
    }
    const snapshot = state
    setSaving(true)
    try {
      const design = await designs.update(savedId, await input({ title, description, tags }, snapshot))
      saved(design, snapshot)
    } catch (e) {
      if (e instanceof LibraryError && e.status === 404) {
        // deleted from My patterns in the meantime: save it as a new one
        setSavedId(null)
        setAsking(true)
        notify('This pattern is no longer in My patterns. Save it again to keep it.')
      } else {
        notify(`Couldn't save: ${(e as Error).message}`)
      }
    } finally {
      setSaving(false)
    }
  }

  // The first save, from the save dialog. Throws so the dialog can show what went wrong.
  async function saveNew(details: SaveDetails) {
    const snapshot = state
    setSaving(true)
    try {
      const design = await designs.create(await input(details, snapshot))
      saved(design, snapshot)
      setAsking(false)
      notify(`Saved “${design.title}” to My patterns.`)
    } finally {
      setSaving(false)
    }
  }

  // Open a saved design in place of the current project
  function open(design: SavedDesign): boolean {
    let data: DesignData
    try {
      data = readDesign(design.data)
    } catch (e) {
      notify(e instanceof FileError ? `Couldn't open “${design.title}”: ${e.message}` : `Couldn't open “${design.title}”.`)
      return false
    }
    loadState(data.project)
    setSavedId(design.id)
    setTitle(design.title)
    setDescription(design.description)
    setTags(design.tags)
    setMarkClean(true)
    setRestoreOffer(false)
    return true
  }

  // A new, unsaved project (a template or a blank canvas)
  function detach(name: string) {
    setSavedId(null)
    setTitle(name)
    setDescription('')
    setTags([])
    setMarkClean(true)
    setRestoreOffer(false)
  }

  // Changed in My patterns while it's open here
  function renamedElsewhere(id: string, newTitle: string) {
    if (id !== savedId) return
    setTitle(newTitle)
    if (!dirty) setMarkClean(true)
  }
  function deletedElsewhere(id: string) {
    if (id === savedId) setSavedId(null)
  }

  // "Go back to the saved version" from the restore offer
  async function revert() {
    setRestoreOffer(false)
    if (!savedId) return
    try {
      open(await designs.get(savedId))
    } catch (e) {
      notify(`Couldn't load the saved version: ${(e as Error).message}`)
    }
  }

  return {
    savedId, description, tags, dirty, saving, asking, setAsking,
    save, saveNew, open, detach, revert, renamedElsewhere, deletedElsewhere,
    restoreOffer, dismissRestore: () => setRestoreOffer(false),
  }
}

export type SavedDesignState = ReturnType<typeof useSavedDesign>
