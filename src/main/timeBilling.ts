import { formatDateDe } from '../shared/domain/dates'
import { emptyInvoice } from '../shared/domain/documents'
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

function lineFromTimeEntry(entry: TimeEntry): DocumentLineItemInput {
  const timeRange =
    entry.startTime && entry.endTime ? ` ${entry.startTime}–${entry.endTime}` : ''
  return {
    itemType: 'service',
    catalogItemId: null,
    description: `${formatDateDe(entry.workDate)}${timeRange}: ${entry.description}`,
    quantity: entry.durationHours,
    unit: 'Std.',
    unitPrice: entry.hourlyRate,
    vatRate: entry.vatRate
  }
}

function loadBillableEntries(db: AppDatabase, entryIds: number[]): TimeEntry[] {
  if (!entryIds.length) {
    throw new Error('Bitte mindestens einen offenen Zeiteintrag auswählen.')
  }
  const uniqueIds = [...new Set(entryIds)]
  const entries = uniqueIds.map((id) => {
    const entry = getTimeEntry(db, id)
    if (!entry) {
      throw new Error('Ein ausgewählter Zeiteintrag wurde nicht gefunden.')
    }
    return entry
  })

  const customerId = entries[0].customerId
  const orderId = entries[0].orderId
  for (const entry of entries) {
    if (!entry.billable) {
      throw new Error('Nicht verrechenbare Zeiteinträge können nicht übernommen werden.')
    }
    if (entry.billedInvoiceId) {
      throw new Error('Mindestens ein Zeiteintrag wurde bereits abgerechnet.')
    }
    if (entry.customerId !== customerId) {
      throw new Error('Bitte nur Zeiteinträge desselben Kunden übernehmen.')
    }
    if (entry.orderId !== orderId) {
      throw new Error('Bitte nur Zeiteinträge desselben Auftrags übernehmen.')
    }
  }
  return entries
}

export function billTimeEntries(db: AppDatabase, input: TimeBillingInput): Invoice {
  const entries = loadBillableEntries(db, input.entryIds)
  const customer = getCustomer(db, entries[0].customerId)
  if (!customer) {
    throw new Error('Kunde wurde nicht gefunden.')
  }
  const items = entries.map(lineFromTimeEntry)
  const settings = getSettings(db)

  return db.transaction(() => {
    let invoice: Invoice
    if (input.invoiceId) {
      const existing = getInvoice(db, input.invoiceId)
      if (!existing) {
        throw new Error('Rechnung wurde nicht gefunden.')
      }
      if (existing.status !== 'draft') {
        throw new Error('Zeiteinträge können nur an Rechnungsentwürfe angehängt werden.')
      }
      if (existing.customerId !== customer.id) {
        throw new Error('Die Rechnung gehört nicht zum gewählten Kunden.')
      }
      if (existing.documentType === 'credit_note') {
        throw new Error('Zeiteinträge können nicht an eine Gutschrift angehängt werden.')
      }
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
        items: [...invoiceItemsAsInput(existing), ...items]
      })
    } else {
      const draft = emptyInvoice(settings, customer)
      invoice = createInvoice(db, {
        ...draft,
        orderId: entries[0].orderId,
        notes: entries[0].orderNumber
          ? `Abrechnung Zeiterfassung zu Auftrag ${entries[0].orderNumber}`
          : 'Abrechnung Zeiterfassung',
        items
      })
    }
    markTimeEntriesBilled(
      db,
      entries.map((entry) => entry.id),
      invoice.id
    )
    const billed = getInvoice(db, invoice.id)
    if (!billed) {
      throw new Error('Rechnung konnte nicht erstellt werden.')
    }
    return billed
  })
}
