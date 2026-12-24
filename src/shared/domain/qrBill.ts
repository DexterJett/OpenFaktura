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

  const missingFields: string[] = []
  if (!settings.company.companyName.trim()) {
    missingFields.push('Firmenname')
  }
  if (!settings.company.street.trim()) {
    missingFields.push('Strasse')
  }
  if (!settings.company.zip.trim()) {
    missingFields.push('PLZ')
  }
  if (!settings.company.city.trim()) {
    missingFields.push('Ort')
  }
  if (!settings.company.country.trim()) {
    missingFields.push('Land')
  }
  const account = preferredQrAccount(settings)
  if (!account) {
    missingFields.push('IBAN oder QR-IBAN')
  } else if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(account)) {
    missingFields.push('gültige IBAN oder QR-IBAN')
  }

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
    message: `Die QR-Rechnung ist eingeschaltet, aber es fehlen Angaben: ${missingFields.join(', ')}. Bitte ergänzen Sie diese unter Einstellungen.`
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
