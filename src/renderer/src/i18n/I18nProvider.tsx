import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  resolveUiLocale,
  setCurrentLocale,
  translate,
  type AppLocale,
  type TranslationKey,
  type TranslationParams,
  type UiLanguageSetting
} from '@shared/i18n'
import type { AppSettings } from '@shared/types'

interface I18nContextValue {
  locale: AppLocale
  uiLanguage: UiLanguageSetting
  systemLocale: string
  t: (key: TranslationKey, params?: TranslationParams) => string
  applySettings: (settings: AppSettings) => void
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({
  settings,
  children
}: {
  settings: AppSettings | null
  children: ReactNode
}) {
  const [systemLocale, setSystemLocale] = useState('de')
  const uiLanguage = settings?.uiLanguage ?? 'system'
  const locale = resolveUiLocale(uiLanguage, systemLocale)
  setCurrentLocale(locale)

  useEffect(() => {
    void window.openfaktura.locale.getSystem().then(setSystemLocale).catch(() => undefined)
  }, [])

  useEffect(() => {
    setCurrentLocale(locale)
    document.documentElement.lang = locale
  }, [locale])

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) => translate(locale, key, params),
    [locale]
  )

  const applySettings = useCallback((next: AppSettings) => {
    const resolved = resolveUiLocale(next.uiLanguage, systemLocale)
    setCurrentLocale(resolved)
  }, [systemLocale])

  const value = useMemo(
    () => ({ locale, uiLanguage, systemLocale, t, applySettings }),
    [locale, uiLanguage, systemLocale, t, applySettings]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext)
  if (!value) {
    throw new Error('I18nProvider fehlt.')
  }
  return value
}
