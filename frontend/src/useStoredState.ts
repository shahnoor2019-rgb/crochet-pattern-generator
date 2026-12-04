import { useEffect, useState } from 'react'

// Like useState, but the value is saved in the browser so it survives a refresh
export function useStoredState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved ? (JSON.parse(saved) as T) : initial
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