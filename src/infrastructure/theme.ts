export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'aegisos-theme'
const listeners = new Set<() => void>()

function readStored(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

let theme: Theme = readStored() ?? 'dark'

function apply(themeValue: Theme): void {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('light', themeValue === 'light')
}

apply(theme)

export function getTheme(): Theme {
  return theme
}

export function setTheme(next: Theme): void {
  if (next === theme) return
  theme = next
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // storage unavailable; theme still applies for this session
  }
  apply(theme)
  for (const listener of listeners) listener()
}

export function toggleTheme(): void {
  setTheme(theme === 'dark' ? 'light' : 'dark')
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
