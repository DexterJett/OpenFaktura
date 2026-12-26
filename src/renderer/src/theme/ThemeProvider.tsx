import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { nextThemeMode, type ThemeMode } from '@shared/ui/theme'
import { applyThemeClass, readStoredTheme, storedThemeOrNull, writeStoredTheme } from '../lib/preferences'

interface ThemeContextValue {
  theme: ThemeMode
  setTheme: (mode: ThemeMode) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => readStoredTheme())

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode)
    writeStoredTheme(mode)
    applyThemeClass(mode)
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(nextThemeMode(theme))
  }, [setTheme, theme])

  useEffect(() => {
    applyThemeClass(theme)
  }, [theme])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (): void => {
      if (storedThemeOrNull()) {
        return
      }
      const mode = media.matches ? 'dark' : 'light'
      setThemeState(mode)
      applyThemeClass(mode)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('ThemeProvider fehlt.')
  }
  return context
}
