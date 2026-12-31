export const APP_LOCALES = ['de', 'en', 'fr', 'it', 'pl', 'pt'] as const

export type AppLocale = (typeof APP_LOCALES)[number]

export type UiLanguageSetting = 'system' | AppLocale

export type CustomerDocumentLanguage = '' | AppLocale

export const DEFAULT_LOCALE: AppLocale = 'de'

export const LOCALE_NATIVE_NAMES: Record<AppLocale, string> = {
  de: 'Deutsch',
  en: 'English',
  fr: 'Français',
  it: 'Italiano',
  pl: 'Polski',
  pt: 'Português'
}

export const INTL_LOCALES: Record<AppLocale, string> = {
  de: 'de-CH',
  en: 'en-GB',
  fr: 'fr-CH',
  it: 'it-CH',
  pl: 'pl-PL',
  pt: 'pt-PT'
}

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (APP_LOCALES as readonly string[]).includes(value)
}

export function isUiLanguageSetting(value: unknown): value is UiLanguageSetting {
  return value === 'system' || isAppLocale(value)
}

export function parseAppLocale(value: unknown, fallback: AppLocale = DEFAULT_LOCALE): AppLocale {
  return isAppLocale(value) ? value : fallback
}

export function parseCustomerDocumentLanguage(value: unknown): CustomerDocumentLanguage {
  if (value === '' || value == null) {
    return ''
  }
  return isAppLocale(value) ? value : ''
}

export function resolveSystemLocale(systemLocale: string | null | undefined): AppLocale {
  const raw = (systemLocale ?? '').trim().toLowerCase().replace('_', '-')
  if (!raw) {
    return DEFAULT_LOCALE
  }
  const language = raw.split('-')[0]
  return isAppLocale(language) ? language : DEFAULT_LOCALE
}

export function resolveUiLocale(
  setting: UiLanguageSetting | null | undefined,
  systemLocale: string | null | undefined
): AppLocale {
  if (setting && setting !== 'system' && isAppLocale(setting)) {
    return setting
  }
  return resolveSystemLocale(systemLocale)
}

export function resolveDocumentLanguage(options: {
  explicit?: string | null
  customerLanguage?: string | null
  defaultLanguage?: string | null
}): AppLocale {
  if (isAppLocale(options.explicit)) {
    return options.explicit
  }
  if (isAppLocale(options.customerLanguage)) {
    return options.customerLanguage
  }
  return parseAppLocale(options.defaultLanguage)
}

export function qrBillLanguage(locale: AppLocale): 'DE' | 'EN' | 'FR' | 'IT' {
  if (locale === 'de') {
    return 'DE'
  }
  if (locale === 'fr') {
    return 'FR'
  }
  if (locale === 'it') {
    return 'IT'
  }
  return 'EN'
}
