import { formatDate } from '../shared/domain/dates'
import { emptyInvoice } from '../shared/domain/documents'
import { resolveDocumentLanguage, type AppLocale } from '../shared/i18n/locales'
import { td } from '../shared/i18n/document'
import type { DocumentLineItemInput, Invoice, TimeBillingInput, TimeEntry } from '../shared/types'
import { getCustomer } from './db/customersRepo'
import type { AppDatabase } from './db/database'
import {
  createInvoice,
  getInvoice,
  invoiceItemsAsInput,
  updateInvoice
} from './db/invoicesRepo'
import { getSettings } from './db/settingsRepo'
import { getTimeEntry, markTimeEntriesBilled } from './db/timeEntriesRepo'
import { fail } from '../shared/i18n/fail'

function lineFromTimeEntry(entry: TimeEntry, locale: AppLocale): DocumentLineItemInput {
  const timeRange =
    entry.startTime && entry.endTime ? ` ${entry.startTime}–${entry.endTime}` : ''
  return {
    itemType: 'service',
    catalogItemId: null,
    description: `${formatDate(entry.workDate, locale)}${timeRange}: ${entry.description}`,
    quantity: entry.durationHours,
    unit: td(locale, 'labels.units.hour'),
    unitPrice: entry.hourlyRate,
    vatRate: entry.vatRate
  }
}

function loadBillableEntries(db: AppDatabase, entryIds: number[]): TimeEntry[] {
  if (!entryIds.length) {
    fail('errors.timeSelectOne')
  }
  const uniqueIds = [...new Set(entryIds)]
  const entries = uniqueIds.map((id) => {
    const entry = getTimeEntry(db, id)
    if (!entry) {
      fail('errors.timeEntryMissing')
    }
    return entry
  })

  const customerId = entries[0].customerId
  const orderId = entries[0].orderId
  for (const entry of entries) {
    if (!entry.billable) {
      fail('errors.timeNotBillable')
    }
    if (entry.billedInvoiceId) {
      fail('errors.timeAlreadyBilled')
    }
    if (entry.customerId !== customerId) {
      fail('errors.timeSameCustomer')
    }
    if (entry.orderId !== orderId) {
      fail('errors.timeSameOrder')
    }
  }
  return entries
}

export function billTimeEntries(db: AppDatabase, input: TimeBillingInput): Invoice {
  const entries = loadBillableEntries(db, input.entryIds)
  const customer = getCustomer(db, entries[0].customerId)
  if (!customer) {
    fail('errors.customerNotFound')
  }
  const settings = getSettings(db)

  return db.transaction(() => {
    let invoice: Invoice
    if (input.invoiceId) {
      const existing = getInvoice(db, input.invoiceId)
      if (!existing) {
        fail('errors.invoiceNotFound')
      }
      if (existing.status !== 'draft') {
        fail('errors.invoiceDraftOnlyTime')
      }
      if (existing.customerId !== customer.id) {
        fail('errors.invoiceWrongCustomer')
      }
      if (existing.documentType === 'credit_note') {
        fail('errors.timeOnCreditNote')
      }
      const items = entries.map((entry) => lineFromTimeEntry(entry, existing.documentLanguage))
      invoice = updateInvoice(db, existing.id, {
        documentType: existing.documentType,
        orderId: existing.orderId ?? entries[0].orderId,
        relatedInvoiceId: existing.relatedInvoiceId,
        customerId: existing.customerId,
        billingName: existing.billingName,
        billingStreet: existing.billingStreet,
        billingZip: existing.billingZip,
        billingCity: existing.billingCity,
        billingCountry: existing.billingCountry,
        siteStreet: existing.siteStreet,
        siteZip: existing.siteZip,
        siteCity: existing.siteCity,
        siteNotes: existing.siteNotes,
        issueDate: existing.issueDate,
        dueDate: existing.dueDate,
        paidDate: existing.paidDate,
        status: existing.status,
        currency: existing.currency,
        notes: existing.notes,
        documentLanguage: existing.documentLanguage,
        items: [...invoiceItemsAsInput(existing), ...items]
      })
    } else {
      const draft = emptyInvoice(settings, customer)
      const locale = resolveDocumentLanguage({
        explicit: draft.documentLanguage,
        customerLanguage: customer.documentLanguage,
        defaultLanguage: settings.documentLanguage
      })
      invoice = createInvoice(db, {
        ...draft,
        orderId: entries[0].orderId,
        notes: entries[0].orderNumber
          ? td(locale, 'errors.timeBillingNoteOrder', { number: entries[0].orderNumber })
          : td(locale, 'errors.timeBillingNote'),
        items: entries.map((entry) => lineFromTimeEntry(entry, locale))
      })
    }
    markTimeEntriesBilled(
      db,
      entries.map((entry) => entry.id),
      invoice.id
    )
    const billed = getInvoice(db, invoice.id)
    if (!billed) {
      fail('errors.invoiceCreateFailed')
    }
    return billed
  })
}
