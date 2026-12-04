import { useMemo, useRef, useState } from 'react'
import { assemblyNotes, eyePlacementNotes } from './assembly'
import { API_BASE } from './config'
import { profileInInches } from './customShape'
import type { Preset } from './library'
import { abbreviationsFor, materialsFor } from './materials'
import { mirrorPart } from './mirror'
import type { CustomShapeDraft } from './ProfileEditor'
import { placeParts } from './surface'
import { partsOf } from './templates'
import type { Template } from './templates'
import { aspectLock, withDefaults } from './types'
import type { BuilderPart, PartPattern } from './types'
import { useHistory } from './useHistory'
import { useStoredState } from './useStoredState'
import { DEFAULT_YARN, describeGauge, designSize, estimateGauge, hookLabel } from './yarn'
import type { Gauge, YarnChoice } from './yarn'

// Everything about the project you're working on: the design, its undo history, the yarn, the
// generated pattern and your progress. All of it is saved in the browser as you go.

// A simple bear to start with, made from library parts
const STARTER: BuilderPart[] = [
  { id: 1, name: 'Body', type: 'oval', kind: 'eggBody', x: 4, y: 5.75, width: 3, height: 3.5, rotation: 0, depth: 0, color: '#d9a184' },
  { id: 2, name: 'Head', type: 'sphere', kind: 'roundHead', x: 4, y: 2.5, width: 3, height: 3, rotation: 0, depth: 0, color: '#e8b59a' },
  { id: 3, name: 'Left ear', type: 'oval', kind: 'roundEar', x: 2.8, y: 1.2, width: 1, height: 0.85, rotation: -25, depth: 0, color: '#e8b59a' },
  { id: 4, name: 'Right ear', type: 'oval', kind: 'roundEar', x: 5.2, y: 1.2, width: 1, height: 0.85, rotation: 25, depth: 0, color: '#e8b59a' },
  { id: 5, name: 'Snout', type: 'circle', kind: 'snout', x: 4, y: 3.05, width: 1.25, height: 1.25, rotation: 0, depth: 0, color: '#f6e3d3' },
  { id: 6, name: 'Nose', type: 'oval', kind: 'nose', x: 4, y: 2.8, width: 0.5, height: 0.35, rotation: 0, depth: 0, color: '#3b2a24' },
  { id: 7, name: 'Left eye', type: 'circle', kind: 'safetyEye', x: 3.35, y: 2.25, width: 0.35, height: 0.35, rotation: 0, depth: 0, color: '#1d1714' },
  { id: 8, name: 'Right eye', type: 'circle', kind: 'safetyEye', x: 4.65, y: 2.25, width: 0.35, height: 0.35, rotation: 0, depth: 0, color: '#1d1714' },
]

const nextIdFor = (parts: BuilderPart[]) => parts.reduce((max, p) => Math.max(max, p.id), 0) + 1
export const progressKey = (result: PartPattern, index: number) => `${index}-${result.name}`

// What a generated pattern was made from, to notice when the design has changed since
const fingerprint = (parts: BuilderPart[], gauge: Gauge) => JSON.stringify([parts, gauge])

export function useProject() {
  // ---------- Saved in the browser ----------
  const [projectName, setProjectName] = useStoredState('crochet.v2.patternName', 'My amigurumi')
  const [projectSize, setProjectSize] = useStoredState('crochet.v2.size', 8)
  // The yarn and hook give an estimated gauge; "Advanced" lets you enter your own instead
  const [yarn, setYarn] = useStoredState<YarnChoice>('crochet.v2.yarn', DEFAULT_YARN,
    (saved) => ({ ...DEFAULT_YARN, ...(saved as Partial<YarnChoice>) }))
  const [stitchesPerInch, setStitchesPerInch] = useStoredState('crochet.v2.spi', 4)
  const [rowsPerInch, setRowsPerInch] = useStoredState('crochet.v2.rpi', 4)
  const [parts, setStoredParts] = useStoredState<BuilderPart[]>('crochet.v2.parts', STARTER, withDefaults)
  const [results, setResults] = useStoredState<PartPattern[]>('crochet.v2.results', [])
  const [notes, setNotes] = useStoredState<string[]>('crochet.v2.notes', [])
  const [progress, setProgress] = useStoredState<Record<string, number>>('crochet.v2.progress', {})
  // The gauge the generated pattern's stitches were worked out for, and what it was made from
  const [patternGauge, setPatternGauge] = useStoredState<Gauge | null>('crochet.v2.patternGauge', null)
  const [patternFor, setPatternFor] = useStoredState<string | null>('crochet.v2.patternFor', null)

  const ownGauge: Gauge = { stitchesPerInch, rowsPerInch }
  const setOwnGauge = (g: Gauge) => { setStitchesPerInch(g.stitchesPerInch); setRowsPerInch(g.rowsPerInch) }
  const gauge: Gauge = useMemo(() => (yarn.ownGauge ? { stitchesPerInch, rowsPerInch } : estimateGauge(yarn)),
    [yarn, stitchesPerInch, rowsPerInch])

  // ---------- Undo history: a drag in 2D or 3D is one step ----------
  const history = useHistory(parts, setStoredParts)
  const setParts = history.set
  const gesture = useRef<string | null>(null)
  const gestures = useRef(0)
  const onGesture = (phase: 'start' | 'end') => {
    gesture.current = phase === 'start' ? `gesture-${++gestures.current}` : null
  }
  const setPartsByGesture = (next: BuilderPart[]) => setParts(next, gesture.current ?? undefined)
  const editPart = (id: number, changes: Partial<BuilderPart>) =>
    setPartsByGesture(parts.map((p) => (p.id === id ? { ...p, ...changes } : p)))

  // ---------- Selection ----------
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const canvasSize = Math.max(2, projectSize)
  const selected = parts.find((p) => p.id === selectedId) ?? null
  const hostId = useMemo(
    () => (selected ? placeParts(parts, canvasSize).get(selected.id)?.hostId ?? null : null),
    [parts, canvasSize, selected])
  const selectedHost = parts.find((p) => p.id === hostId) ?? null

  // ---------- Editing parts ----------
  function addPart(preset: Preset) {
    // Basic shapes are numbered from 1 ("Sphere 1"); named parts only from the second ("Ear 2")
    const count = parts.filter((p) => p.kind === preset.kind).length
    const name = preset.category === 'basic' ? `${preset.name} ${count + 1}`
      : count === 0 ? preset.name : `${preset.name} ${count + 1}`
    const part: BuilderPart = {
      id: nextIdFor(parts), name, type: preset.type, kind: preset.kind,
      x: canvasSize / 2, y: canvasSize / 2, width: preset.width, height: preset.height,
      rotation: 0, depth: 0, color: preset.color,
    }
    setParts([...parts, part])
    setSelectedId(part.id)
  }

  function updateSelected(changes: Partial<BuilderPart>) {
    if (!selected) return
    // typing in one field merges into one undo step
    setParts(parts.map((p) => (p.id === selected.id ? { ...p, ...changes } : p)),
      `${selected.id}:${Object.keys(changes).sort().join(',')}`)
  }

  function setSize(dimension: 'width' | 'height', value: number) {
    if (!selected || Number.isNaN(value) || value <= 0) return
    const lock = aspectLock(selected.type)
    if (lock !== null) updateSelected({ width: value, height: value * lock })
    else updateSelected(dimension === 'width' ? { width: value } : { height: value })
  }

  function deleteSelected() {
    setParts(parts.filter((p) => p.id !== selectedId))
    setSelectedId(null)
  }

  function addCopy(copy: Omit<BuilderPart, 'id'>) {
    const part = { ...copy, id: nextIdFor(parts) }
    setParts([...parts, part])
    setSelectedId(part.id)
  }

  function duplicateSelected() {
    if (!selected) return
    // Offset by half an inch so the copy is visible; go the other way near the edge
    const shift = (v: number) => (v + 0.5 <= canvasSize ? v + 0.5 : v - 0.5)
    addCopy({ ...selected, name: `${selected.name} copy`, x: shift(selected.x), y: shift(selected.y) })
  }

  function mirrorSelected() {
    if (!selected) return
    addCopy(mirrorPart(selected, canvasSize)) // flipped across the vertical center line
  }

  function bringToFront() {
    if (!selected) return
    setParts([...parts.filter((p) => p.id !== selected.id), selected])
  }

  // ---------- Custom shapes (the profile editor) ----------
  const [editing, setEditing] = useState<{ partId: number | null } | null>(null)
  const editingPart = editing?.partId != null ? parts.find((p) => p.id === editing.partId) : undefined
  const editorInitial: CustomShapeDraft | null = editingPart?.profile
    ? { name: editingPart.name, width: editingPart.width, height: editingPart.height,
        color: editingPart.color, profile: editingPart.profile }
    : null

  function saveCustomShape(draft: CustomShapeDraft) {
    const partId = editing?.partId ?? null
    if (partId === null) {
      const part: BuilderPart = {
        id: nextIdFor(parts), type: 'oval', kind: 'custom', // sized and dragged like an oval
        x: canvasSize / 2, y: canvasSize / 2, rotation: 0, depth: 0, ...draft,
      }
      setParts([...parts, part])
      setSelectedId(part.id)
    } else {
      setParts(parts.map((p) => (p.id === partId ? { ...p, ...draft } : p)))
    }
    setEditing(null)
  }

  // ---------- Starting over ----------
  function clearPattern() {
    setResults([])
    setNotes([])
    setProgress({})
    setPatternGauge(null)
    setPatternFor(null)
    setSelectedId(null)
    setError('')
  }

  function startOver() {
    if (!window.confirm('Start a new project? This clears your canvas, pattern, and progress.')) return false
    setParts([]) // a blank canvas (Undo brings the old parts back)
    clearPattern()
    return true
  }

  // Load a template (or a blank canvas) in place of the current design. Undo brings it back.
  function startFrom(template: Template | null) {
    if (parts.length > 0 && !window.confirm('Replace your current design?')) return false
    setParts(template ? partsOf(template) : [])
    // your yarn and gauge stay as they are: the template's parts are its finished size in inches
    if (template) setProjectSize(template.projectSize)
    clearPattern()
    return true
  }

  // ---------- The pattern ----------
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const stale = results.length > 0 && patternFor !== null && patternFor !== fingerprint(parts, gauge)

  // Ask the backend for the whole pattern; true when it worked
  async function generate(): Promise<boolean> {
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`${API_BASE}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gauge,
          parts: parts.map((p) => ({
            name: p.name, type: p.type, kind: p.kind,
            profile: p.kind === 'custom' ? profileInInches(p) : undefined,
            diameter: p.width, height: p.height,
          })),
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error ?? 'Something went wrong')
        return false
      }
      // Safety eyes and embroidered eyes start with where they go on the face
      const patterns: PartPattern[] = data.parts
      const placed = eyePlacementNotes(parts, patterns)
      setResults(patterns.map((r, i) => {
        const note = placed.get(parts[i]?.id)
        return note ? { ...r, rounds: [note, ...r.rounds] } : r
      }))
      setNotes(assemblyNotes(parts, patterns))
      setPatternGauge(gauge)
      setPatternFor(fingerprint(parts, gauge))
      return true
    } catch {
      setError('Could not reach the pattern server. Is the backend running?')
      return false
    } finally {
      setLoading(false)
    }
  }

  const materials = useMemo(() => materialsFor(parts, gauge, yarn), [parts, gauge, yarn])
  const abbreviations = useMemo(() => abbreviationsFor(results), [results])
  const workedAt = patternGauge ?? gauge
  const patternSummary = [
    `Finished size: about ${Math.round(designSize(parts).height * 2) / 2}" tall`,
    `Gauge: ${describeGauge(workedAt)} (${workedAt.stitchesPerInch * 4} sc = 4"), worked tightly on a ` +
      `${hookLabel(yarn.hookMm)} hook so the stuffing doesn't show`,
  ]

  // ---------- Progress (the row counter) ----------
  function setDone(key: string, value: number, total: number) {
    setProgress({ ...progress, [key]: Math.max(0, Math.min(total, value)) })
  }
  const doneIn = (result: PartPattern, i: number) => Math.min(progress[progressKey(result, i)] ?? 0, result.rounds.length)
  const totalRounds = results.reduce((sum, r) => sum + r.rounds.length, 0)
  const totalDone = results.reduce((sum, r, i) => sum + doneIn(r, i), 0)

  return {
    projectName, setProjectName, projectSize, setProjectSize, canvasSize,
    yarn, setYarn, gauge, ownGauge, setOwnGauge,
    parts, setParts, setPartsByGesture, editPart, onGesture, history,
    selectedId, setSelectedId, selected, selectedHost,
    addPart, updateSelected, setSize, deleteSelected, duplicateSelected, mirrorSelected, bringToFront,
    editing, setEditing, editorInitial, saveCustomShape,
    startOver, startFrom,
    results, notes, patternGauge, stale, generate, loading, error,
    materials, abbreviations, patternSummary,
    progress, setProgress, setDone, doneIn, totalRounds, totalDone,
  }
}

export type Project = ReturnType<typeof useProject>
