import type { InvoiceStatus } from '../types'
import { todayIsoDate } from './dates'

export function isInvoiceOverdue(
  invoice: { status: InvoiceStatus; dueDate: string },
  today: string = todayIsoDate()
): boolean {
  if (invoice.status !== 'open' && invoice.status !== 'overdue') {
    return false
  }
  return Boolean(invoice.dueDate) && invoice.dueDate < today
}

export function effectiveInvoiceStatus(
  invoice: { status: InvoiceStatus; dueDate: string },
  today: string = todayIsoDate()
): InvoiceStatus {
  if (isInvoiceOverdue(invoice, today)) {
    return 'overdue'
  }
  if (invoice.status === 'overdue' && invoice.dueDate >= today) {
    return 'open'
  }
  return invoice.status
}
