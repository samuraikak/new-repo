import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const THEME_KEY = 'sn_theme'
const THEME_EVENT = 'sn-theme-changed'

function readStoredTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY)
    if (v === 'dark' || v === 'light') return v
  } catch {
    // storage unavailable
  }
  return 'light'
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // storage unavailable
  }
}

let current: Theme = readStoredTheme()
applyTheme(current)

function setTheme(next: Theme) {
  if (next === current) return
  current = next
  applyTheme(next)
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }))
}

export function getTheme(): Theme {
  return current
}

export function toggleTheme(): void {
  setTheme(current === 'dark' ? 'light' : 'dark')
}

export function setThemeMode(theme: Theme): void {
  setTheme(theme)
}

export function useTheme(): [Theme, () => void] {
  const [theme, setThemeState] = useState<Theme>(current)

  useEffect(() => {
    const onChange = (e: Event) => {
      setThemeState((e as CustomEvent).detail as Theme)
    }
    window.addEventListener(THEME_EVENT, onChange)
    return () => window.removeEventListener(THEME_EVENT, onChange)
  }, [])

  return [theme, toggleTheme]
}