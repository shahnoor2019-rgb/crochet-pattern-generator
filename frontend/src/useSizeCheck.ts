import { useEffect, useState } from 'react'
import { API_BASE } from './config'
import type { BuilderPart } from './types'

// What the backend says about each part's size (POST /api/limits/check): the size it really
// crochets to, how many rounds and how much yarn it takes, and any warnings
export interface PartCheck {
  name: string
  kind: string
  tooSmall: boolean
  minWidth: number
  minHeight: number
  finishedWidth: number
  finishedHeight: number
  rounds: number
  yards: number
  warnings: string[]
}

const DEBOUNCE_MS = 350

// Checked a moment after the design stops changing (not on every frame of a drag)
export function useSizeCheck(parts: BuilderPart[], body: unknown): Map<number, PartCheck> {
  const [checks, setChecks] = useState(new Map<number, PartCheck>())
  const payload = JSON.stringify(body)
  const ids = parts.map((p) => p.id).join(',')

  useEffect(() => {
    if (ids === '') {
      setChecks(new Map())
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${API_BASE}/limits/check`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, signal: controller.signal,
        })
        if (!response.ok) return
        const list = (await response.json()) as PartCheck[]
        const order = ids.split(',').map(Number)
        setChecks(new Map(list.map((c, i) => [order[i], c])))
      } catch {
        // offline or cancelled: keep what we had
      }
    }, DEBOUNCE_MS)
    return () => { clearTimeout(timer); controller.abort() }
  }, [payload, ids])

  return checks
}
