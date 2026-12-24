import { emptyInvoice } from '../shared/domain/documents'
import type { Invoice } from '../shared/types'
import { getCustomer } from './db/customersRepo'
import type { AppDatabase } from './db/database'
import {
  cancelInvoice,
  createInvoice,
  getInvoice,
  invoiceItemsAsInput
} from './db/invoicesRepo'
import { getOrder, orderItemsAsInput, setOrderStatus } from './db/ordersRepo'
import { getSettings } from './db/settingsRepo'

export function convertOrderToInvoice(db: AppDatabase, orderId: number): Invoice {
  const order = getOrder(db, orderId)
  if (!order) {
    throw new Error('Auftrag wurde nicht gefunden.')
  }
  if (order.status === 'canceled') {
    throw new Error('Stornierte Aufträge können nicht in eine Rechnung umgewandelt werden.')
  }
  if (order.status === 'invoiced') {
    throw new Error('Dieser Auftrag wurde bereits abgerechnet.')
  }
  const customer = getCustomer(db, order.customerId)
  if (!customer) {
    throw new Error('Kunde wurde nicht gefunden.')
  }

  const settings = getSettings(db)
  const input = emptyInvoice(settings, customer)
  return db.transaction(() => {
    const invoice = createInvoice(db, {
      ...input,
      documentType: 'invoice',
      orderId: order.id,
      siteStreet: order.siteStreet,
      siteZip: order.siteZip,
      siteCity: order.siteCity,
      siteNotes: order.siteNotes,
      notes: order.notes,
      items: orderItemsAsInput(order)
    })
    setOrderStatus(db, order.id, 'invoiced')
    return invoice
  })
}

export function createPartialInvoiceFromOrder(db: AppDatabase, orderId: number): Invoice {
  const settings = getSettings(db)
  if (!settings.features.partial_and_credit_notes) {
    throw new Error('Teilrechnungen sind in den Moduleinstellungen deaktiviert.')
  }
  const order = getOrder(db, orderId)
  if (!order) {
    throw new Error('Auftrag wurde nicht gefunden.')
  }
  if (order.status === 'canceled') {
    throw new Error('Stornierte Aufträge können nicht teilverrechnet werden.')
  }
  const customer = getCustomer(db, order.customerId)
  if (!customer) {
    throw new Error('Kunde wurde nicht gefunden.')
  }

  const input = emptyInvoice(settings, customer)
  return createInvoice(db, {
    ...input,
    documentType: 'partial_invoice',
    orderId: order.id,
    siteStreet: order.siteStreet,
    siteZip: order.siteZip,
    siteCity: order.siteCity,
    siteNotes: order.siteNotes,
    notes: order.notes,
    items: orderItemsAsInput(order)
  })
}

export function createCreditNoteFromInvoice(db: AppDatabase, invoiceId: number): Invoice {
  const settings = getSettings(db)
  if (!settings.features.partial_and_credit_notes) {
    throw new Error('Gutschriften sind in den Moduleinstellungen deaktiviert.')
  }
  const invoice = getInvoice(db, invoiceId)
  if (!invoice) {
    throw new Error('Rechnung wurde nicht gefunden.')
  }
  if (invoice.documentType === 'credit_note') {
    throw new Error('Zu einer Gutschrift kann keine weitere Gutschrift erstellt werden.')
  }
  if (invoice.status === 'canceled') {
    throw new Error('Stornierte Rechnungen können nicht gutgeschrieben werden.')
  }

  const creditNote = createInvoice(
    db,
    {
      documentType: 'credit_note',
      orderId: invoice.orderId,
      relatedInvoiceId: invoice.id,
      customerId: invoice.customerId,
      billingName: invoice.billingName,
      billingStreet: invoice.billingStreet,
      billingZip: invoice.billingZip,
      billingCity: invoice.billingCity,
      billingCountry: invoice.billingCountry,
      siteStreet: invoice.siteStreet,
      siteZip: invoice.siteZip,
      siteCity: invoice.siteCity,
      siteNotes: invoice.siteNotes,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      paidDate: '',
      status: 'draft',
      currency: invoice.currency,
      notes: `Gutschrift zu ${invoice.invoiceNumber}`,
      items: invoiceItemsAsInput(invoice)
    },
    { vatMode: invoice.vatMode }
  )

  if (invoice.status !== 'paid') {
    cancelInvoice(db, invoice.id)
  }

  return creditNote
}
