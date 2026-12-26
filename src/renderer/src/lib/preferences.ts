import { EFFECTS_STORAGE_KEY, parseEffectsEnabled, serializeEffectsEnabled } from '@shared/ui/effects'
import { THEME_STORAGE_KEY, parseThemeMode, resolveInitialTheme, type ThemeMode } from '@shared/ui/theme'

export function readStoredTheme(): ThemeMode {
  const stored = safeGet(THEME_STORAGE_KEY)
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  return resolveInitialTheme(stored, prefersDark)
}

export function writeStoredTheme(mode: ThemeMode): void {
  safeSet(THEME_STORAGE_KEY, mode)
}

export function applyThemeClass(mode: ThemeMode): void {
  document.documentElement.classList.toggle('dark', mode === 'dark')
  document.documentElement.style.colorScheme = mode
}

export function readEffectsEnabled(): boolean {
  return parseEffectsEnabled(safeGet(EFFECTS_STORAGE_KEY))
}

export function writeEffectsEnabled(enabled: boolean): void {
  safeSet(EFFECTS_STORAGE_KEY, serializeEffectsEnabled(enabled))
  window.dispatchEvent(new Event('openfaktura:effects'))
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function storedThemeOrNull(): ThemeMode | null {
  return parseThemeMode(safeGet(THEME_STORAGE_KEY))
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Persistence is best-effort in restricted environments.
  }
}
