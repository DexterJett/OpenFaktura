import { formatDate } from '../domain/dates'
import { INTL_LOCALES, type AppLocale } from './locales'
import { translate, type TranslationKey, type TranslationParams } from './translate'

export function td(locale: AppLocale, key: TranslationKey, params?: TranslationParams): string {
  return translate(locale, key, params)
}

export function formatDocumentDate(isoDate: string, locale: AppLocale): string {
  return formatDate(isoDate, locale)
}

export function formatDocumentMoney(value: number, currency: 'CHF' | 'EUR', locale: AppLocale): string {
  return new Intl.NumberFormat(locale === 'de' || locale === 'fr' || locale === 'it' ? 'de-CH' : INTL_LOCALES[locale], {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value)
}
