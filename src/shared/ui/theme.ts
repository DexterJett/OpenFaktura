import { t } from '../i18n'

export const THEME_STORAGE_KEY = 'openfaktura.theme'

export type ThemeMode = 'light' | 'dark'

export function parseThemeMode(raw: string | null | undefined): ThemeMode | null {
  if (raw === 'light' || raw === 'dark') {
    return raw
  }
  return null
}

export function resolveInitialTheme(stored: string | null | undefined, prefersDark: boolean): ThemeMode {
  return parseThemeMode(stored) ?? (prefersDark ? 'dark' : 'light')
}

export function nextThemeMode(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark'
}

export function themeLabel(mode: ThemeMode): string {
  return mode === 'dark' ? t('theme.dark') : t('theme.light')
}
