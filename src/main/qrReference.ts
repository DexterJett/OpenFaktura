import {
  calculateQRReferenceChecksum,
  calculateSCORReferenceChecksum,
  isQRIBAN
} from 'swissqrbill/utils'
import type { AppSettings } from '../shared/types'
import { preferredQrAccount } from '../shared/domain/qrBill'

function digitsFrom(value: string): string {
  return value.replace(/\D/g, '')
}

export function buildQrReference(invoiceNumber: string, invoiceId: number): string {
  const digits = digitsFrom(invoiceNumber) || String(invoiceId)
  const body = digits.slice(-26).padStart(26, '0')
  return `${body}${calculateQRReferenceChecksum(body)}`
}

export function buildScorReference(invoiceNumber: string, invoiceId: number): string {
  const body = (invoiceNumber.replace(/[^A-Za-z0-9]/g, '').toUpperCase() || `INV${invoiceId}`).slice(0, 21)
  return `RF${calculateSCORReferenceChecksum(body)}${body}`
}

export function buildPaymentReference(
  settings: AppSettings,
  invoiceNumber: string,
  invoiceId: number
): string {
  const account = preferredQrAccount(settings)
  if (account && isQRIBAN(account)) {
    return buildQrReference(invoiceNumber, invoiceId)
  }
  return buildScorReference(invoiceNumber, invoiceId)
}
