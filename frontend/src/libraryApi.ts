import { API_BASE } from './config'
import type { DesignData, ShapeData } from './designFile'

// The saved library on the backend (/api/library). Until there are real accounts, each browser
// gets a random anonymous id the first time, kept in localStorage and sent with every request;
// the backend only shows and changes the items saved under that id. Clearing the browser's
// storage (or using another browser) starts an empty library.

const OWNER_KEY = 'crochet.v2.ownerId'

export function ownerId(): string {
  try {
    let id = localStorage.getItem(OWNER_KEY)
    if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
      id = crypto.randomUUID()
      localStorage.setItem(OWNER_KEY, id)
    }
    return id
  } catch {
    // storage blocked: a fresh id for this page only
    return (ownerFallback ??= crypto.randomUUID())
  }
}
let ownerFallback: string | undefined

export class LibraryError extends Error {
  readonly status: number // 0 when the server couldn't be reached
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}/library${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-Owner-Id': ownerId(), ...init.headers },
    })
  } catch {
    throw new LibraryError("Couldn't reach the server. If you're online, it may be waking up (about 30 seconds), so try again in a moment.", 0)
  }
  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new LibraryError(body.error ?? `Something went wrong (${response.status})`, response.status)
  return body as T
}

const json = (method: string, body?: unknown): RequestInit =>
  ({ method, body: body === undefined ? undefined : JSON.stringify(body) })

// ---------- Designs ----------

export interface DesignSummary {
  id: string
  title: string
  description: string
  tags: string[]
  thumbnail: string | null
  partCount: number
  finishedHeight: number | null
  yarnWeight: string | null
  schemaVersion: number
  createdAt: string
  updatedAt: string
}
export interface SavedDesign extends DesignSummary { data: DesignData }

export interface DesignInput {
  title: string
  description: string
  tags: string[]
  data: DesignData
  thumbnail: string | null
  finishedHeight: number | null
}

export interface Page<T> { items: T[]; total: number; page: number; size: number }

export type SortBy = 'updated' | 'name' | 'created'
export interface DesignQuery {
  q?: string
  tag?: string
  minParts?: number
  maxParts?: number
  minHeight?: number
  maxHeight?: number
  yarnWeight?: string
  sort?: SortBy
  page?: number
  size?: number
}

function params(query: object) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const designs = {
  search: (query: DesignQuery = {}) => request<Page<DesignSummary>>(`/designs${params(query)}`),
  get: (id: string) => request<SavedDesign>(`/designs/${id}`),
  create: (input: DesignInput) => request<SavedDesign>('/designs', json('POST', input)),
  update: (id: string, input: DesignInput) => request<SavedDesign>(`/designs/${id}`, json('PUT', input)),
  rename: (id: string, title: string) => request<SavedDesign>(`/designs/${id}/title`, json('PATCH', { title })),
  duplicate: (id: string) => request<SavedDesign>(`/designs/${id}/duplicate`, json('POST')),
  remove: (id: string) => request<void>(`/designs/${id}`, json('DELETE')),
}

// ---------- Shapes ----------

export interface SavedShape {
  id: string
  title: string
  thumbnail: string | null
  data: ShapeData
  schemaVersion: number
  createdAt: string
  updatedAt: string
}
export interface ShapeInput { title: string; data: ShapeData; thumbnail: string | null }

export const shapes = {
  list: (q?: string) => request<Page<SavedShape>>(`/shapes${params({ q })}`),
  get: (id: string) => request<SavedShape>(`/shapes/${id}`),
  create: (input: ShapeInput) => request<SavedShape>('/shapes', json('POST', input)),
  update: (id: string, input: ShapeInput) => request<SavedShape>(`/shapes/${id}`, json('PUT', input)),
  rename: (id: string, title: string) => request<SavedShape>(`/shapes/${id}/title`, json('PATCH', { title })),
  duplicate: (id: string) => request<SavedShape>(`/shapes/${id}/duplicate`, json('POST')),
  remove: (id: string) => request<void>(`/shapes/${id}`, json('DELETE')),
}
