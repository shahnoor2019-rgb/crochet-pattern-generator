import { useEffect, useMemo, useRef, useState } from 'react'
import { assemblyNotes, eyePlacementNotes } from './assembly'
import { API_BASE } from './config'
import { profileInInches } from './customShape'
import type { ProjectState } from './designFile'
import type { Preset } from './library'
import { abbreviationsFor, materialsFor } from './materials'
import { mirrorPart } from './mirror'
import type { CustomShapeDraft } from './ProfileEditor'
import {
  boundsOf, broughtBack, canvasFor, centeredOn, listNames, partsOffCanvas, scaleBy, scaleToHeight, sizedFor, smallestCanvas,
} from './scaleDesign'
import type { ScalePlan } from './scaleDesign'
import { placeParts } from './surface'
import { DEFAULT_TEMPLATE, partsOf } from './templates'
import type { Template } from './templates'
import {
  EMBROIDERY_SWAP, enlargedToMinimum, isTooSmall, limitsOf, resize, swappedForEmbroidery, tooSmallMessage,
} from './sizeLimits'
import type { PartLimits } from './sizeLimits'
import { withDefaults } from './types'
import type { BuilderPart, PartPattern, PartYarn } from './types'
import { useHistory } from './useHistory'
import { useLimits } from './useLimits'
import { useSavedDesign } from './useSavedDesign'
import { useSizeCheck } from './useSizeCheck'
import { isFirstVisit, useStoredState } from './useStoredState'
import {
  DEFAULT_YARN, describeGauge, designSize, estimateGauge, hookLabel, partGauge, partYarnLabel, sizeFactor,
  suggestHook, yarnLabel,
} from './yarn'
import type { Gauge, YarnChoice } from './yarn'
import { WEIGHTS } from './yarnData'
import type { FiberId } from './yarnData'

// Everything about the project you're working on: the design, its undo history, the yarn, the
// generated pattern and your progress. All of it is autosaved in the browser as you go, and can be
// saved to My patterns (useSavedDesign).

const nextIdFor = (parts: BuilderPart[]) => parts.reduce((max, p) => Math.max(max, p.id), 0) + 1
// A message over the canvas; a deleted part's notice can put it back
export interface Notice {
  text: string
  id: number
  undo?: { part: BuilderPart; index: number }
}

// A deleted part back in its old place in the drawing order (or on top, if the list got shorter)
export function restored(parts: BuilderPart[], part: BuilderPart, index: number): BuilderPart[] {
  const next = [...parts]
  next.splice(Math.min(Math.max(0, index), next.length), 0, part)
  return next
}

export const progressKey = (result: PartPattern, index: number) => `${index}-${result.name}`

// What a generated pattern was made from, to notice when the design has changed since
const fingerprint = (parts: BuilderPart[], gauge: Gauge) => JSON.stringify([parts, gauge])

// Plush yarns rarely come thin, so small details in a thinner yarn are made in acrylic instead
const PLUSH = new Set<FiberId>(['chenille', 'velvet'])

// A part as the backend wants it, for /generate and /limits/check
function partInput(p: BuilderPart, gauge: Gauge) {
  return {
    name: p.name, type: p.type, kind: p.kind,
    profile: p.kind === 'custom' ? profileInInches(p) : undefined,
    diameter: p.width, height: p.height,
    gauge: p.yarn ? partGauge(p, gauge) : undefined,
  }
}

export function useProject() {
  // ---------- Saved in the browser ----------
  const [projectName, setProjectName] = useStoredState('crochet.v2.patternName', 'My amigurumi')
  const [projectSize, setProjectSize] = useStoredState('crochet.v2.size', 8)
  // The yarn and hook give an estimated gauge; "Advanced" lets you enter your own instead
  const [yarn, setYarn] = useStoredState<YarnChoice>('crochet.v2.yarn', DEFAULT_YARN,
    (saved) => ({ ...DEFAULT_YARN, ...(saved as Partial<YarnChoice>) }))
  const [stitchesPerInch, setStitchesPerInch] = useStoredState('crochet.v2.spi', 4)
  const [rowsPerInch, setRowsPerInch] = useStoredState('crochet.v2.rpi', 4)
  // Until a new visitor picks in the welcome, the canvas behind it shows the default template.
  // There's no separate starter design: every new project comes from TEMPLATES.
  const [parts, setStoredParts] = useStoredState<BuilderPart[]>('crochet.v2.parts', partsOf(DEFAULT_TEMPLATE), withDefaults)
  // A new visitor first sees the welcome template chooser; returning users have an autosaved design
  const [welcoming, setWelcoming] = useState(isFirstVisit)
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

  // ---------- Saving to My patterns ----------
  const state: ProjectState = useMemo(() => ({
    projectSize, yarn, ownGauge: { stitchesPerInch, rowsPerInch }, parts, results, notes, progress, patternGauge, patternFor,
  }), [projectSize, yarn, stitchesPerInch, rowsPerInch, parts, results, notes, progress, patternGauge, patternFor])

  // Put a saved project in place of this one (opening a saved design). Undo starts afresh.
  function loadState(next: ProjectState) {
    setProjectSize(next.projectSize)
    setYarn(next.yarn)
    setOwnGauge(next.ownGauge)
    setStoredParts(next.parts)
    history.reset()
    setResults(next.results)
    setNotes(next.notes)
    setProgress(next.progress)
    setPatternGauge(next.patternGauge)
    setPatternFor(next.patternFor)
    setSelectedId(null)
    setEditing(null)
    setError('')
    requestFit()
  }

  // ---------- Selection ----------
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const canvasSize = Math.max(2, projectSize)
  const selected = parts.find((p) => p.id === selectedId) ?? null
  const hostId = useMemo(
    () => (selected ? placeParts(parts, canvasSize).get(selected.id)?.hostId ?? null : null),
    [parts, canvasSize, selected])
  const selectedHost = parts.find((p) => p.id === hostId) ?? null

  // The latest parts, for steps that finish after waiting on the server
  const latest = useRef(parts)
  useEffect(() => { latest.current = parts }, [parts])

  // ---------- Size limits: what each part can really be crocheted at ----------
  const limits = useLimits([gauge, ...parts.filter((p) => p.yarn).map((p) => partGauge(p, gauge))])
  const limitsFor = (p: BuilderPart): PartLimits | null => limitsOf(limits.get(partGauge(p, gauge)), p)
  const yarnName = yarn.ownGauge ? 'your gauge' : yarnLabel(yarn)
  const yarnOf = (p: BuilderPart) => (p.yarn ? partYarnLabel(p.yarn) : yarnName)
  // Too small for their yarn: highlighted on the canvas and listed in the inspector (never deleted)
  const tooSmall = parts.filter((p) => isTooSmall(limitsFor(p), p.width, p.height))
  const tooSmallIds = new Set(tooSmall.map((p) => p.id))
  const smallMessage = (p: BuilderPart) => {
    const l = limitsFor(p)
    return l ? tooSmallMessage(l, yarnOf(p)) : ''
  }
  const checks = useSizeCheck(parts, { gauge, parts: parts.map((p) => partInput(p, gauge)) })

  // A short message shown over the canvas for a few seconds
  const [notice, setNotice] = useState<Notice | null>(null)
  const notify = (text: string) => setNotice({ text, id: Date.now() })

  // Ask the 2D canvas to fit the design to the screen (after a template, a rescale or opening a design)
  const [fitRequest, setFitRequest] = useState(0)
  const requestFit = () => setFitRequest((n) => n + 1)

  const saved = useSavedDesign({ title: projectName, setTitle: setProjectName, state, loadState, notify })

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

  // Typed in the inspector: snapped to a size the pattern can make, never below the minimum
  function setSize(dimension: 'width' | 'height', value: number) {
    if (!selected || Number.isNaN(value) || value <= 0) return
    const l = limitsFor(selected)
    const asked = dimension === 'width' ? { w: value, h: selected.height } : { w: selected.width, h: value }
    const next = resize(selected, l, asked.w, asked.h)
    if (next.tooSmall && l) notify(tooSmallMessage(l, yarnOf(selected)))
    updateSelected({ width: next.width, height: next.height })
  }

  // Dragged in 2D past the minimum: the drag stops there and says why
  function onTooSmall(part: BuilderPart) {
    const message = smallMessage(part)
    if (message && notice?.text !== message) notify(message)
  }

  // ---------- Fixes for parts that are too small for their yarn ----------
  const replacePart = (id: number, next: (p: BuilderPart) => BuilderPart) =>
    setParts(latest.current.map((p) => (p.id === id ? next(p) : p)))

  function enlargeToMinimum(ids: number[]) {
    const fix = new Set(ids)
    setParts(latest.current.map((p) => {
      const l = limitsFor(p)
      if (!fix.has(p.id) || !l) return p
      const { width, height } = enlargedToMinimum(p, l)
      return { ...p, width, height }
    }))
  }

  function swapForEmbroidery(id: number) {
    const part = latest.current.find((p) => p.id === id)
    if (!part || !EMBROIDERY_SWAP[part.kind]) return
    const next = swappedForEmbroidery(part)
    replacePart(id, () => next)
    notify(next.kind === 'safetyEye'
      ? `${part.name} is now a ${Math.round(next.width * 25.4)} mm safety eye.`
      : `${part.name} is now embroidered instead of crocheted.`)
  }

  function setPartYarn(id: number, partYarn: PartYarn | undefined) {
    replacePart(id, (p) => {
      if (partYarn) return { ...p, yarn: partYarn }
      const { yarn: _own, ...rest } = p
      return rest
    })
  }

  // A part's own yarn of the given weight: the project's fiber (acrylic for plush yarns, which
  // rarely come thin) and the usual amigurumi hook for it
  const yarnOfWeight = (weight: PartYarn['weight']): PartYarn =>
    ({ weight, fiber: PLUSH.has(yarn.fiber) ? 'acrylic' : yarn.fiber, hookMm: suggestHook(weight) })

  // The thickest yarn thinner than this part's that can make it at its size
  async function thinnerYarnFor(id: number) {
    const part = latest.current.find((p) => p.id === id)
    if (!part) return
    const from = WEIGHTS.findIndex((w) => w.id === (part.yarn?.weight ?? yarn.weight))
    for (let i = from - 1; i >= 0; i--) {
      const choice = yarnOfWeight(WEIGHTS[i].id)
      const table = await limits.load(estimateGauge({ ...choice, wpi: null }))
      if (!table) {
        notify('Could not reach the pattern server to check yarn sizes.')
        return
      }
      if (!isTooSmall(limitsOf(table, part), part.width, part.height)) {
        setPartYarn(id, choice)
        notify(`${part.name} is now made in ${partYarnLabel(choice)} yarn on a ${hookLabel(choice.hookMm)} hook.`)
        return
      }
    }
    notify(`Even the thinnest yarn can't make ${part.name} this small. Enlarge it, or embroider it instead.`)
  }

  // Deleting asks nothing: the notice offers "Undo" instead (phones have no Delete key to regret)
  function deleteSelected() {
    if (!selected) return
    const index = parts.findIndex((p) => p.id === selected.id)
    setParts(parts.filter((p) => p.id !== selected.id))
    setSelectedId(null)
    setNotice({ text: `${selected.name} deleted.`, id: Date.now(), undo: { part: selected, index } })
  }

  // The notice's Undo: put that part back where it was, even after other edits since
  function undoDelete() {
    const undo = notice?.undo
    setNotice(null)
    if (!undo || parts.some((p) => p.id === undo.part.id)) return
    setParts(restored(parts, undo.part, undo.index))
    setSelectedId(undo.part.id)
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

  // A drawn shape (new, or from My shapes) added to the middle of the canvas
  function addCustomShape(draft: CustomShapeDraft) {
    const { name, width, height, color, profile } = draft
    const part: BuilderPart = {
      id: nextIdFor(parts), type: 'oval', kind: 'custom', // sized and dragged like an oval
      x: canvasSize / 2, y: canvasSize / 2, rotation: 0, depth: 0, name, width, height, color, profile,
    }
    setParts([...parts, part])
    setSelectedId(part.id)
  }

  function saveCustomShape(draft: CustomShapeDraft) {
    const partId = editing?.partId ?? null
    if (partId === null) {
      addCustomShape(draft)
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

  // Load a template (or a blank canvas) in place of the current design. Undo brings it back.
  // This is the one way a new project starts: the Templates menu, "Start a new project" and the
  // first-visit welcome all come through here, so they all use the same template data.
  // Your yarn and gauge stay as they are, and the template is sized for them: its parts are drawn
  // for worsted acrylic, so in a thicker yarn it comes out bigger (same stitch counts). If some parts
  // would still be too small to crochet in your yarn, the whole template grows until they aren't.
  // `fresh` is for the first visit: nothing to replace, so no question and nothing to undo.
  function startFrom(template: Template | null, { fresh = false } = {}) {
    if (!fresh && parts.length > 0
      && !window.confirm('Start a new project? This replaces your design and clears its pattern and progress.')) return false
    const put = (next: BuilderPart[]) => {
      if (fresh) { setStoredParts(next); history.reset() } else setParts(next)
    }
    clearPattern()
    saved.detach(template ? template.name : 'My amigurumi') // a new project, not a change to the saved one
    if (!template) {
      put([])
      return true
    }
    const table = limits.get(gauge)
    const base = partsOf(template)
    const sized = sizedFor(base, sizeFactor(template.gauge, gauge), (p) => limitsOf(table, p))
    put(sized.parts)
    setProjectSize(sized.canvasSize)
    requestFit()
    const tall = `about ${Math.round(sized.height * 2) / 2} in tall`
    if (sized.grownBy > 1) {
      notify(`Made ${template.name} bigger (${tall}) so ${listNames(sized.tooSmall)} can be crocheted in ${yarnName}. `
        + 'For a smaller toy, pick a thinner yarn in Yarn & hook before choosing the template.')
    } else if (Math.abs(sized.height - designSize(base).height) > 0.5) {
      notify(`Sized ${template.name} for ${yarnName}: ${tall}.`)
    }
    return true
  }

  // The first-visit welcome: pick a template or a blank canvas. Closing it without picking
  // starts the default template, sized for the yarn like any other pick.
  function welcome(template: Template | null) {
    setWelcoming(false)
    startFrom(template, { fresh: true })
  }
  const closeWelcome = () => welcome(DEFAULT_TEMPLATE)

  // ---------- Project size: the finished height of the design ----------
  const designHeight = boundsOf(parts)?.height ?? 0

  function applyPlan(plan: ScalePlan, verb: string) {
    setParts(plan.parts)
    setProjectSize(plan.canvasSize)
    requestFit()
    const tall = `${Math.round(plan.height * 10) / 10} in`
    if (plan.limited) {
      notify(`Stopped at ${tall} tall: that's as small as ${listNames(plan.limitedBy)} can be crocheted in ${yarnName}. `
        + 'For a smaller toy, pick a thinner yarn in Yarn & hook.')
    } else {
      notify(`${verb} your design to about ${tall} tall.`)
    }
  }

  // Typed in "Project size": every part grows or shrinks together, down to the smallest the yarn allows
  function scaleDesignTo(height: number) {
    const plan = scaleToHeight(latest.current, height, limitsFor)
    if (!plan || (Math.abs(plan.factor - 1) < 0.001 && !plan.limited)) return
    applyPlan(plan, 'Scaled')
  }

  // "Resize canvas only": the drawing area changes and the design stays the same size, centered.
  // It can't shrink past the design, so no part ends up off the canvas.
  function resizeCanvas(size: number) {
    const smallest = smallestCanvas(latest.current)
    const next = Math.max(size, latest.current.length > 0 ? smallest : 2)
    if (next > size) notify(`The canvas can't be smaller than your design: ${next} in.`)
    setProjectSize(next)
    const centered = centeredOn(latest.current, next)
    if (centered !== latest.current) setParts(centered) // only an undo step if something moved
  }

  // The yarn changed: scale the design so the stitch counts stay the same, which is the size it
  // would normally be in the new yarn (a template's usual size, for example). Never below what
  // the new yarn can make.
  async function rescaleForGauge(from: Gauge, to: Gauge) {
    const table = await limits.load(to)
    const plan = scaleBy(latest.current, sizeFactor(from, to),
      (p) => (p.yarn ? limitsOf(limits.get(partGauge(p, to)), p) : limitsOf(table, p)))
    if (plan) applyPlan(plan, 'Rescaled')
  }

  // ---------- Parts that ended up off the canvas ----------
  const offCanvas = partsOffCanvas(parts, canvasSize)

  // The canvas size isn't part of the undo history, so undoing a rescale could leave the restored
  // design bigger than the canvas. After an undo or redo, the canvas grows back to fit it.
  const afterUndo = useRef(false)
  useEffect(() => {
    if (!afterUndo.current) return
    afterUndo.current = false
    if (smallestCanvas(parts) > canvasSize || partsOffCanvas(parts, canvasSize).length > 0) {
      setProjectSize(Math.max(canvasSize, canvasFor(parts)))
    }
  }, [parts, canvasSize, setProjectSize])
  const undoable = {
    ...history,
    undo: () => { afterUndo.current = true; history.undo() },
    redo: () => { afterUndo.current = true; history.redo() },
  }

  function bringBack() {
    const next = broughtBack(latest.current, canvasSize)
    setParts(next.parts)
    setProjectSize(next.canvasSize)
    requestFit()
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
        body: JSON.stringify({ gauge, parts: parts.map((p) => partInput(p, gauge)) }),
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
      setError("Couldn't reach the pattern server. If you're online, it may be waking up (about 30 seconds), so try again in a moment.")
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
    designHeight, scaleDesignTo, resizeCanvas, rescaleForGauge, offCanvas, bringBack, fitRequest, requestFit,
    yarn, setYarn, gauge, ownGauge, setOwnGauge,
    parts, setParts, setPartsByGesture, editPart, onGesture, history: undoable,
    selectedId, setSelectedId, selected, selectedHost,
    addPart, updateSelected, setSize, deleteSelected, undoDelete, duplicateSelected, mirrorSelected, bringToFront,
    limitsFor, tooSmall, tooSmallIds, smallMessage, checks, yarnName, yarnOf, onTooSmall, notice, notify,
    enlargeToMinimum, swapForEmbroidery, thinnerYarnFor, setPartYarn, yarnOfWeight,
    editing, setEditing, editorInitial, saveCustomShape, addCustomShape,
    saved, state,
    startFrom, welcoming, welcome, closeWelcome,
    results, notes, patternGauge, stale, generate, loading, error,
    materials, abbreviations, patternSummary,
    progress, setProgress, setDone, doneIn, totalRounds, totalDone,
  }
}

export type Project = ReturnType<typeof useProject>
