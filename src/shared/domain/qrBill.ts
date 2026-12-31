import { t, type TranslationKey } from '../i18n'
import type { AppSettings, QrBillReadiness } from '../types'

function normalizeIban(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

export function preferredQrAccount(settings: AppSettings): string {
  const qrIban = normalizeIban(settings.bank.qrIban)
  if (qrIban) {
    return qrIban
  }
  return normalizeIban(settings.bank.iban)
}

export function getQrBillReadiness(settings: AppSettings): QrBillReadiness {
  if (!settings.features.qr_bill) {
    return {
      enabled: false,
      ready: false,
      missingFields: [],
      message: ''
    }
  }

  const missingKeys: TranslationKey[] = []
  if (!settings.company.companyName.trim()) {
    missingKeys.push('qr.companyName')
  }
  if (!settings.company.street.trim()) {
    missingKeys.push('qr.street')
  }
  if (!settings.company.zip.trim()) {
    missingKeys.push('qr.zip')
  }
  if (!settings.company.city.trim()) {
    missingKeys.push('qr.city')
  }
  if (!settings.company.country.trim()) {
    missingKeys.push('qr.country')
  }
  const account = preferredQrAccount(settings)
  if (!account) {
    missingKeys.push('qr.iban')
  } else if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(account)) {
    missingKeys.push('qr.validIban')
  }
  const missingFields = missingKeys.map((key) => t(key))

  if (missingFields.length === 0) {
    return {
      enabled: true,
      ready: true,
      missingFields: [],
      message: ''
    }
  }

  return {
    enabled: true,
    ready: false,
    missingFields,
    message: t('qr.missing', { fields: missingFields.join(', ') })
  }
}

export function normalizeCountryCode(value: string, fallback = 'LI'): string {
  const trimmed = value.trim().toUpperCase()
  if (trimmed.length === 2) {
    return trimmed
  }
  if (trimmed === 'LIECHTENSTEIN') {
    return 'LI'
  }
  if (trimmed === 'SCHWEIZ' || trimmed === 'SWITZERLAND' || trimmed === 'SUISSE') {
    return 'CH'
  }
  if (trimmed === 'DEUTSCHLAND' || trimmed === 'GERMANY') {
    return 'DE'
  }
  if (trimmed === 'ÖSTERREICH' || trimmed === 'OESTERREICH' || trimmed === 'AUSTRIA') {
    return 'AT'
  }
  return fallback
}
