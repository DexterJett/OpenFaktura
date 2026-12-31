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
import { fail } from '../shared/i18n/fail'

export function convertOrderToInvoice(db: AppDatabase, orderId: number): Invoice {
  const order = getOrder(db, orderId)
  if (!order) {
    fail('errors.orderNotFound')
  }
  if (order.status === 'canceled') {
    fail('errors.orderCanceledInvoice')
  }
  if (order.status === 'invoiced') {
    fail('errors.orderAlreadyInvoiced')
  }
  const customer = getCustomer(db, order.customerId)
  if (!customer) {
    fail('errors.customerNotFound')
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
    fail('errors.partialDisabled')
  }
  const order = getOrder(db, orderId)
  if (!order) {
    fail('errors.orderNotFound')
  }
  if (order.status === 'canceled') {
    fail('errors.orderCanceledPartial')
  }
  const customer = getCustomer(db, order.customerId)
  if (!customer) {
    fail('errors.customerNotFound')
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
    fail('errors.creditNotesDisabled')
  }
  const invoice = getInvoice(db, invoiceId)
  if (!invoice) {
    fail('errors.invoiceNotFound')
  }
  if (invoice.documentType === 'credit_note') {
    fail('errors.creditNoteOnCreditNote')
  }
  if (invoice.status === 'canceled') {
    fail('errors.canceledNoCredit')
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
      notes: invoice.notes,
      documentLanguage: invoice.documentLanguage,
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
    fail('errors.quoteRejected')
  }
  if (quote.convertedOrderId || quote.convertedInvoiceId) {
    fail('errors.quoteAlreadyConverted')
  }
}

export function convertQuoteToOrder(db: AppDatabase, quoteId: number): Order {
  const quote = getQuote(db, quoteId)
  if (!quote) {
    fail('errors.quoteNotFound')
  }
  assertQuoteConvertible(quote)
  const customer = getCustomer(db, quote.customerId)
  if (!customer) {
    fail('errors.customerNotFound')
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
    fail('errors.quoteNotFound')
  }
  assertQuoteConvertible(quote)
  const customer = getCustomer(db, quote.customerId)
  if (!customer) {
    fail('errors.customerNotFound')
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
        documentLanguage: quote.documentLanguage,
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
    fail('errors.templateNotFound')
  }
  if (!template.active) {
    fail('errors.templatePaused')
  }
  if (options.requireDue && !isRecurringDue(template, today)) {
    fail('errors.templateNotDue')
  }
  if (template.endDate && template.nextRunDate > template.endDate) {
    advanceRecurringTemplate(db, template.id, template.nextRunDate, false)
    fail('errors.templateEnded')
  }

  const customer = getCustomer(db, template.customerId)
  if (!customer) {
    fail('errors.customerNotFound')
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
