import { todayIsoDate } from '../shared/domain/dates'
import { emptyInvoice, emptyOrder } from '../shared/domain/documents'
import { advanceRecurringDate, isRecurringDue } from '../shared/domain/recurring'
import type { Invoice, Order, Quote, RecurringGenerateResult } from '../shared/types'
import { getCustomer } from './db/customersRepo'
import type { AppDatabase } from './db/database'
import {
  cancelInvoice,
  createInvoice,
  getInvoice,
  invoiceItemsAsInput
} from './db/invoicesRepo'
import { createOrder, getOrder, orderItemsAsInput, setOrderStatus } from './db/ordersRepo'
import {
  getQuote,
  markQuoteAccepted,
  quoteItemsAsInput
} from './db/quotesRepo'
import {
  advanceRecurringTemplate,
  getRecurringTemplate,
  listDueRecurringTemplates,
  recurringItemsAsInput
} from './db/recurringRepo'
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

function assertQuoteConvertible(quote: Quote): void {
  if (quote.status === 'rejected') {
    throw new Error('Abgelehnte Angebote können nicht umgewandelt werden.')
  }
  if (quote.convertedOrderId || quote.convertedInvoiceId) {
    throw new Error('Dieses Angebot wurde bereits umgewandelt.')
  }
}

export function convertQuoteToOrder(db: AppDatabase, quoteId: number): Order {
  const quote = getQuote(db, quoteId)
  if (!quote) {
    throw new Error('Angebot wurde nicht gefunden.')
  }
  assertQuoteConvertible(quote)
  const customer = getCustomer(db, quote.customerId)
  if (!customer) {
    throw new Error('Kunde wurde nicht gefunden.')
  }

  return db.transaction(() => {
    const order = createOrder(db, {
      ...emptyOrder(customer),
      title: `Angebot ${quote.quoteNumber}`,
      description: quote.notes,
      orderDate: todayIsoDate(),
      status: 'draft',
      siteStreet: quote.siteStreet,
      siteZip: quote.siteZip,
      siteCity: quote.siteCity,
      siteNotes: quote.siteNotes,
      notes: quote.notes,
      items: quoteItemsAsInput(quote)
    })
    markQuoteAccepted(db, quote.id, { orderId: order.id })
    return order
  })
}

export function convertQuoteToInvoice(db: AppDatabase, quoteId: number): Invoice {
  const quote = getQuote(db, quoteId)
  if (!quote) {
    throw new Error('Angebot wurde nicht gefunden.')
  }
  assertQuoteConvertible(quote)
  const customer = getCustomer(db, quote.customerId)
  if (!customer) {
    throw new Error('Kunde wurde nicht gefunden.')
  }

  const settings = getSettings(db)
  const input = emptyInvoice(settings, customer)
  return db.transaction(() => {
    const invoice = createInvoice(
      db,
      {
        ...input,
        documentType: 'invoice',
        billingName: quote.billingName,
        billingStreet: quote.billingStreet,
        billingZip: quote.billingZip,
        billingCity: quote.billingCity,
        billingCountry: quote.billingCountry,
        siteStreet: quote.siteStreet,
        siteZip: quote.siteZip,
        siteCity: quote.siteCity,
        siteNotes: quote.siteNotes,
        currency: quote.currency,
        notes: quote.notes,
        items: quoteItemsAsInput(quote)
      },
      { vatMode: quote.vatMode }
    )
    markQuoteAccepted(db, quote.id, { invoiceId: invoice.id })
    return invoice
  })
}

function generateInvoiceFromTemplate(
  db: AppDatabase,
  templateId: number,
  today: string,
  options: { requireDue: boolean }
): Invoice {
  const template = getRecurringTemplate(db, templateId)
  if (!template) {
    throw new Error('Vorlage wurde nicht gefunden.')
  }
  if (!template.active) {
    throw new Error('Pausierte Vorlagen können nicht abgerechnet werden.')
  }
  if (options.requireDue && !isRecurringDue(template, today)) {
    throw new Error('Diese Vorlage ist noch nicht fällig.')
  }
  if (template.endDate && template.nextRunDate > template.endDate) {
    advanceRecurringTemplate(db, template.id, template.nextRunDate, false)
    throw new Error('Das Enddatum der Vorlage ist erreicht.')
  }

  const customer = getCustomer(db, template.customerId)
  if (!customer) {
    throw new Error('Kunde wurde nicht gefunden.')
  }
  const settings = getSettings(db)
  const invoice = createInvoice(db, {
    ...emptyInvoice(settings, customer),
    documentType: 'invoice',
    siteStreet: template.siteStreet,
    siteZip: template.siteZip,
    siteCity: template.siteCity,
    siteNotes: template.siteNotes,
    issueDate: today,
    dueDate: '',
    status: template.autoMarkOpen ? 'open' : 'draft',
    currency: template.currency,
    notes: template.notes || template.title,
    items: recurringItemsAsInput(template)
  })

  const nextRunDate = advanceRecurringDate(template.nextRunDate, template.interval)
  const stillActive = !(template.endDate && nextRunDate > template.endDate)
  advanceRecurringTemplate(db, template.id, nextRunDate, stillActive)
  return invoice
}

export function generateInvoiceFromRecurringTemplate(
  db: AppDatabase,
  templateId: number,
  today: string = todayIsoDate()
): Invoice {
  return db.transaction(() => generateInvoiceFromTemplate(db, templateId, today, { requireDue: false }))
}

export function generateDueRecurringInvoices(
  db: AppDatabase,
  today: string = todayIsoDate()
): RecurringGenerateResult {
  const due = listDueRecurringTemplates(db, today)
  return db.transaction(() => {
    const invoices: Invoice[] = []
    for (const template of due) {
      invoices.push(generateInvoiceFromTemplate(db, template.id, today, { requireDue: true }))
    }
    return { invoices, generatedCount: invoices.length }
  })
}
