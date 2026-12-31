import { de, type Messages } from './messages/de'
import { en } from './messages/en'
import { fr } from './messages/fr'
import { it } from './messages/it'
import { pl } from './messages/pl'
import { pt } from './messages/pt'
import { DEFAULT_LOCALE, type AppLocale } from './locales'

export type { Messages } from './messages/de'

type NestedKey<T, Prefix extends string = ''> = T extends string
  ? Prefix
  : {
      [K in keyof T & string]: NestedKey<T[K], Prefix extends '' ? K : `${Prefix}.${K}`>
    }[keyof T & string]

export type TranslationKey = NestedKey<Messages>

export type TranslationParams = Record<string, string | number>

const catalogs: Record<AppLocale, Messages> = { de, en, fr, it, pl, pt }

let currentLocale: AppLocale = DEFAULT_LOCALE

export function getCatalog(locale: AppLocale): Messages {
  return catalogs[locale] ?? catalogs[DEFAULT_LOCALE]
}

export function getCurrentLocale(): AppLocale {
  return currentLocale
}

export function setCurrentLocale(locale: AppLocale): void {
  currentLocale = locale
}

function lookup(messages: unknown, key: string): string | undefined {
  let cursor: unknown = messages
  for (const part of key.split('.')) {
    if (!cursor || typeof cursor !== 'object' || !(part in cursor)) {
      return undefined
    }
    cursor = (cursor as Record<string, unknown>)[part]
  }
  return typeof cursor === 'string' ? cursor : undefined
}

export function interpolate(template: string, params?: TranslationParams): string {
  if (!params) {
    return template
  }
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = params[name]
    return value == null ? '' : String(value)
  })
}

export function translate(locale: AppLocale, key: TranslationKey, params?: TranslationParams): string {
  const fromLocale = lookup(getCatalog(locale), key)
  const fromFallback = locale === DEFAULT_LOCALE ? undefined : lookup(getCatalog(DEFAULT_LOCALE), key)
  return interpolate(fromLocale ?? fromFallback ?? key, params)
}

export function t(key: TranslationKey, params?: TranslationParams): string {
  return translate(currentLocale, key, params)
}

export function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') {
    return prefix ? [prefix] : []
  }
  if (!value || typeof value !== 'object') {
    return []
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key)
  )
}
