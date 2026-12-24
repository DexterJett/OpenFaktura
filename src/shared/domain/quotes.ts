import type { QuoteStatus } from '../types'
import { todayIsoDate } from './dates'

export function isQuoteExpired(
  quote: { status: QuoteStatus; validUntil: string },
  today: string = todayIsoDate()
): boolean {
  if (quote.status !== 'sent' && quote.status !== 'expired') {
    return false
  }
  return Boolean(quote.validUntil) && quote.validUntil < today
}

export function effectiveQuoteStatus(
  quote: { status: QuoteStatus; validUntil: string },
  today: string = todayIsoDate()
): QuoteStatus {
  if (isQuoteExpired(quote, today)) {
    return 'expired'
  }
  if (quote.status === 'expired' && quote.validUntil >= today) {
    return 'sent'
  }
  return quote.status
}
