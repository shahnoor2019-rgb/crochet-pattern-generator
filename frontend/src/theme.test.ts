import { describe, expect, it } from 'vitest'
import css from './theme.css?raw'

// Reads the color variables straight from theme.css and checks text against what it sits on
// meets WCAG AA: 4.5:1 for text, 3:1 for focus rings and selection outlines.

function variables(block: string) {
  const vars: Record<string, string> = {}
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)) vars[m[1]] = m[2]
  return vars
}

const light = variables(css.slice(css.indexOf(':root {'), css.indexOf('@media (prefers-color-scheme: dark)')))
const dark = { ...light, ...variables(css.slice(css.indexOf('@media (prefers-color-scheme: dark)'), css.indexOf('Base elements'))) }

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// [text, background]
const TEXT_PAIRS: [string, string][] = [
  ['text', 'bg'], ['text', 'panel'], ['text', 'panel-2'], ['text', 'primary-soft'],
  ['text-muted', 'bg'], ['text-muted', 'panel'], ['text-muted', 'panel-2'],
  ['on-primary', 'primary'], ['on-primary', 'primary-hover'],
  ...(['lavender', 'mint', 'butter', 'blue', 'peach'].map((a) => ['on-accent', a]) as [string, string][]),
  ['danger', 'danger-bg'], ['danger', 'panel'], ['warning-text', 'warning-bg'], ['success', 'panel'],
  ['paper-ink', 'paper'], ['paper-label', 'paper'], ['paper-select', 'paper'],
  ['paper-warn', 'paper'],
]
// [mark, background]: rings, outlines, icons that aren't text
const UI_PAIRS: [string, string][] = [['primary-strong', 'bg'], ['primary-strong', 'panel']]

describe.each([['light', light], ['dark', dark]] as const)('%s theme', (_, vars) => {
  it.each(TEXT_PAIRS)('%s on %s is readable (4.5:1)', (fg, bg) => {
    expect(vars[fg], fg).toBeDefined()
    expect(vars[bg], bg).toBeDefined()
    expect(contrast(vars[fg], vars[bg])).toBeGreaterThanOrEqual(4.5)
  })
  it.each(UI_PAIRS)('%s on %s stands out (3:1)', (fg, bg) => {
    expect(contrast(vars[fg], vars[bg])).toBeGreaterThanOrEqual(3)
  })
})
