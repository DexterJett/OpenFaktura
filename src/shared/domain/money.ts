import { t } from '../i18n'
import type { CurrencyCode } from '../types'

export function roundHalfUp(value: number, decimals = 2): number {
  const factor = 10 ** decimals
  const scaled = value * factor
  const rounded = Math.sign(scaled) * Math.round(Math.abs(scaled) + Number.EPSILON)
  return rounded / factor
}

export function roundToFiveRappen(value: number): number {
  return roundHalfUp(Math.round((value + Number.EPSILON) * 20) / 20, 2)
}

export function roundMoney(
  value: number,
  currency: CurrencyCode,
  roundFiveRappen: boolean
): number {
  if (currency === 'CHF' && roundFiveRappen) {
    return roundToFiveRappen(value)
  }
  return roundHalfUp(value, 2)
}

export function formatMoney(
  value: number,
  currency: CurrencyCode,
  locale = 'de-CH'
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value)
}

export function parseMoneyInput(raw: string): number {
  const normalized = raw.trim().replace(/['\s]/g, '').replace(',', '.')
  if (!normalized) {
    return 0
  }
  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) {
    throw new Error(t('errors.invalidAmount'))
  }
  return parsed
}
