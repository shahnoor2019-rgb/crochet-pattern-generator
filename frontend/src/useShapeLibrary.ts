import { useCallback, useState } from 'react'
import { download, FileError, pickFile, readFile, readShape, SHAPE_SCHEMA, shapeFile } from './designFile'
import type { ShapeData } from './designFile'
import { shapes } from './libraryApi'
import type { SavedShape } from './libraryApi'
import type { CustomShapeDraft } from './ProfileEditor'
import { shapeThumbnail } from './thumbnail'

// "My shapes": custom shapes saved from the profile editor, to reuse in any design

const dataOf = (draft: CustomShapeDraft): ShapeData => ({
  schemaVersion: SHAPE_SCHEMA, name: draft.name.trim() || 'Custom shape',
  width: draft.width, height: draft.height, color: draft.color, profile: draft.profile,
})

// A saved shape as the editor and the canvas want it (null if it can't be read)
export function draftOf(shape: SavedShape): CustomShapeDraft | null {
  try {
    const data = readShape(shape.data)
    return { name: shape.title, width: data.width, height: data.height, color: data.color, profile: data.profile }
  } catch {
    return null
  }
}

export function useShapeLibrary(notify: (text: string) => void) {
  const [items, setItems] = useState<SavedShape[]>([])
  const [loaded, setLoaded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const page = await shapes.list()
      setItems(page.items)
      setError('')
      setLoaded(true)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  const input = async (draft: CustomShapeDraft) => {
    const data = dataOf(draft)
    return { title: data.name, data, thumbnail: await shapeThumbnail(data) }
  }

  // true when it worked
  async function save(draft: CustomShapeDraft) {
    try {
      const shape = await shapes.create(await input(draft))
      setItems((list) => [shape, ...list])
      notify(`Saved “${shape.title}” to My shapes.`)
      return true
    } catch (e) {
      notify(`Couldn't save the shape: ${(e as Error).message}`)
      return false
    }
  }

  async function update(id: string, draft: CustomShapeDraft) {
    try {
      const shape = await shapes.update(id, await input(draft))
      setItems((list) => [shape, ...list.filter((s) => s.id !== id)])
      notify(`Updated “${shape.title}” in My shapes.`)
      return true
    } catch (e) {
      notify(`Couldn't update the shape: ${(e as Error).message}`)
      return false
    }
  }

  // throws, for the rename dialog to show
  async function rename(id: string, title: string) {
    const shape = await shapes.rename(id, title)
    setItems((list) => list.map((s) => (s.id === id ? shape : s)))
  }

  async function duplicate(shape: SavedShape) {
    try {
      const copy = await shapes.duplicate(shape.id)
      setItems((list) => [copy, ...list])
    } catch (e) {
      notify(`Couldn't duplicate “${shape.title}”: ${(e as Error).message}`)
    }
  }

  async function remove(shape: SavedShape) {
    try {
      await shapes.remove(shape.id)
      setItems((list) => list.filter((s) => s.id !== shape.id))
      notify(`Deleted “${shape.title}” from My shapes. Parts already in your designs stay as they are.`)
    } catch (e) {
      notify(`Couldn't delete “${shape.title}”: ${(e as Error).message}`)
    }
  }

  function exportShape(shape: SavedShape) {
    const draft = draftOf(shape)
    if (!draft) { notify(`“${shape.title}” can't be read, so it can't be exported.`); return }
    download(shapeFile(dataOf(draft)))
  }

  async function importFile() {
    try {
      const text = await pickFile()
      if (text === null) return
      const file = readFile(text)
      if (file.format !== 'crochet-shape') {
        throw new FileError('That file is a whole design. Import it on the My patterns page.')
      }
      const { name, width, height, color, profile } = file.shape
      await save({ name, width, height, color, profile })
    } catch (e) {
      notify(`Couldn't import that file. ${(e as Error).message}`)
    }
  }

  return { items, loaded, loading, error, refresh, save, update, rename, duplicate, remove, exportShape, importFile }
}

export type ShapeLibrary = ReturnType<typeof useShapeLibrary>
