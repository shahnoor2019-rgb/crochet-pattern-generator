import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE } from './config'
import type { LimitsTable } from './sizeLimits'
import type { Gauge } from './yarn'

const keyOf = (g: Gauge) => `${g.stitchesPerInch}/${g.rowsPerInch}`

// The size rules for each gauge in use, from GET /api/limits, fetched once per gauge and kept.
// If the backend can't be reached, there are simply no limits: nothing is snapped or flagged.
export function useLimits(gauges: Gauge[]) {
  const cache = useRef(new Map<string, LimitsTable>())
  const pending = useRef(new Map<string, Promise<LimitsTable | null>>())
  const [, setVersion] = useState(0)

  const load = useCallback((g: Gauge): Promise<LimitsTable | null> => {
    const key = keyOf(g)
    const cached = cache.current.get(key)
    if (cached) return Promise.resolve(cached)
    const inFlight = pending.current.get(key)
    if (inFlight) return inFlight
    const params = new URLSearchParams({ stitchesPerInch: String(g.stitchesPerInch), rowsPerInch: String(g.rowsPerInch) })
    const request = fetch(`${API_BASE}/limits?${params}`)
      .then((r) => (r.ok ? (r.json() as Promise<LimitsTable>) : null))
      .catch(() => null)
      .then((table) => {
        pending.current.delete(key)
        if (table) {
          cache.current.set(key, table)
          setVersion((v) => v + 1)
        }
        return table
      })
    pending.current.set(key, request)
    return request
  }, [])

  const wanted = [...new Set(gauges.map(keyOf))].join(',')
  useEffect(() => {
    for (const key of wanted.split(',').filter(Boolean)) {
      const [spi, rpi] = key.split('/').map(Number)
      void load({ stitchesPerInch: spi, rowsPerInch: rpi })
    }
  }, [wanted, load])

  const get = useCallback((g: Gauge) => cache.current.get(keyOf(g)) ?? null, [])
  return { get, load }
}
