// Keyboard shortcut labels for tooltips: "⌘Z" on a Mac, "Ctrl+Z" elsewhere
const MAC = /Mac|iPhone|iPad/.test(navigator.platform)
export const shortcut = (key: string, { shift = false, mod = true } = {}) =>
  MAC ? `${mod ? '⌘' : ''}${shift ? '⇧' : ''}${key}` : `${mod ? 'Ctrl+' : ''}${shift ? 'Shift+' : ''}${key}`

// True when the user is typing somewhere, so shortcuts should stay out of the way
export function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}
