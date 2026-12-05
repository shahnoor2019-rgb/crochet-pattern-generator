import { useEffect, useState } from 'react'

// True the very first time the app opens in this browser: nothing has been autosaved yet.
// Call it before the first render's effects run, since they autosave.
export function isFirstVisit() {
  try {
    return localStorage.getItem('crochet.v2.parts') === null
  } catch {
    return false
  }
}

// Like useState, but the value is saved in the browser so it survives a refresh.
// `revive` can fix up older saved values (e.g. fill in a field added later).
export function useStoredState<T>(key: string, initial: T, revive?: (saved: T) => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      if (!saved) return initial
      const value = JSON.parse(saved) as T
      return revive ? revive(value) : value
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage is full or blocked; the app still works, it just won't remember
    }
  }, [key, value])

  return [value, setValue] as const
}