import { useRef, useState } from 'react'

// Undo and redo for a value (the parts on the canvas).
// Every set() is one undo step, except that consecutive sets with the same `key` merge into one,
// so dragging a part or typing a name undoes in one go instead of one pixel or letter at a time.
export function useHistory<T>(value: T, setValue: (next: T) => void, limit = 100) {
  const past = useRef<T[]>([])
  const future = useRef<T[]>([])
  const lastKey = useRef<string | null>(null)
  const [, rerender] = useState(0) // so canUndo / canRedo stay current

  function set(next: T, key?: string) {
    if (!key || key !== lastKey.current) {
      past.current.push(value)
      if (past.current.length > limit) past.current.shift()
    }
    lastKey.current = key ?? null
    future.current = []
    setValue(next)
    rerender((n) => n + 1)
  }

  function undo() {
    const previous = past.current.pop()
    if (previous === undefined) return
    future.current.push(value)
    lastKey.current = null
    setValue(previous)
    rerender((n) => n + 1)
  }

  function redo() {
    const next = future.current.pop()
    if (next === undefined) return
    past.current.push(value)
    lastKey.current = null
    setValue(next)
    rerender((n) => n + 1)
  }

  // Forget the history, e.g. when a different saved design is opened
  function reset() {
    past.current = []
    future.current = []
    lastKey.current = null
    rerender((n) => n + 1)
  }

  return { set, undo, redo, reset, canUndo: past.current.length > 0, canRedo: future.current.length > 0 }
}
