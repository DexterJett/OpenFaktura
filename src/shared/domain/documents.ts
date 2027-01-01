import { resolveDocumentLanguage } from '../i18n/locales'
import type {
  AppSettings,
  CalculationLineInput,
  CatalogItem,
  CurrencyCode,
  Customer,
  DocumentLineItemInput,
  InvoiceInput,
  OrderInput,
  QuoteInput,
  RecurringTemplateInput,
  VatMode
} from '../types'
import { addDaysIso, todayIsoDate } from './dates'
import { calculateTotals } from './vat'

export function defaultVatRate(settings: AppSettings): number {
  if (settings.vat.vatMode === 'not_vat_liable') {
    return 0
  }
  return settings.vat.rates.find((rate) => rate.id === settings.vat.defaultVatRateId)?.rate ?? 8.1
}

export function emptyLineItem(vatRate: number): DocumentLineItemInput {
  return {
    itemType: 'service',
    catalogItemId: null,
    description: '',
    quantity: 1,
    unit: 'Std.',
    unitPrice: 0,
    vatRate
  }
}

export function lineFromCatalogItem(item: CatalogItem, vatMode: VatMode): DocumentLineItemInput {
  return {
    itemType: item.itemType,
    catalogItemId: item.id,
    description: item.description ? `${item.name} – ${item.description}` : item.name,
    quantity: 1,
    unit: item.unit || (item.itemType === 'product' ? 'Stk.' : 'Std.'),
    unitPrice: item.defaultUnitPrice,
    vatRate: vatMode === 'not_vat_liable' ? 0 : item.defaultVatRate
  }
}

export function toCalculationLines(items: DocumentLineItemInput[]): CalculationLineInput[] {
  return items
    .filter((item) => item.itemType !== 'text' || item.unitPrice !== 0)
    .map((item) => ({
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      vatRate: item.vatRate
    }))
}

export function calculateDocumentTotals(
  items: DocumentLineItemInput[],
  options: {
    vatMode: VatMode
    currency: CurrencyCode
    roundFiveRappen: boolean
  }
) {
  return calculateTotals(toCalculationLines(items), options)
}

export function emptyOrder(customer?: Customer | null): OrderInput {
  return {
    customerId: customer?.id ?? 0,
    title: '',
    description: '',
    orderDate: todayIsoDate(),
    plannedServiceDate: '',
    status: 'draft',
    siteStreet: customer?.siteStreet ?? '',
    siteZip: customer?.siteZip ?? '',
    siteCity: customer?.siteCity ?? '',
    siteNotes: customer?.siteNotes ?? '',
    notes: '',
    items: []
  }
}

export function emptyInvoice(
  settings: AppSettings,
  customer?: Customer | null
): InvoiceInput {
  const issueDate = todayIsoDate()
  return {
    documentType: 'invoice',
    orderId: null,
    relatedInvoiceId: null,
    customerId: customer?.id ?? 0,
    billingName: customer?.companyName ?? '',
    billingStreet: customer?.billingStreet ?? '',
    billingZip: customer?.billingZip ?? '',
    billingCity: customer?.billingCity ?? '',
    billingCountry: customer?.billingCountry || settings.company.country || 'LI',
    siteStreet: customer?.siteStreet ?? '',
    siteZip: customer?.siteZip ?? '',
    siteCity: customer?.siteCity ?? '',
    siteNotes: customer?.siteNotes ?? '',
    issueDate,
    dueDate: addDaysIso(issueDate, settings.bank.defaultPaymentTermsDays || 30),
    paidDate: '',
    status: 'draft',
    currency: settings.bank.defaultCurrency,
    notes: '',
    documentLanguage: resolveDocumentLanguage({
      customerLanguage: customer?.documentLanguage,
      defaultLanguage: settings.documentLanguage
    }),
    externalId: '',
    items: []
  }
}

export function applyCustomerToOrder(order: OrderInput, customer: Customer): OrderInput {
  return {
    ...order,
    customerId: customer.id,
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes
  }
}

export function applyCustomerToInvoice(invoice: InvoiceInput, customer: Customer): InvoiceInput {
  return {
    ...invoice,
    customerId: customer.id,
    billingName: customer.companyName,
    billingStreet: customer.billingStreet,
    billingZip: customer.billingZip,
    billingCity: customer.billingCity,
    billingCountry: customer.billingCountry || invoice.billingCountry,
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes,
    documentLanguage: resolveDocumentLanguage({
      customerLanguage: customer.documentLanguage,
      defaultLanguage: invoice.documentLanguage
    })
  }
}

export function emptyQuote(settings: AppSettings, customer?: Customer | null): QuoteInput {
  const issueDate = todayIsoDate()
  return {
    customerId: customer?.id ?? 0,
    billingName: customer?.companyName ?? '',
    billingStreet: customer?.billingStreet ?? '',
    billingZip: customer?.billingZip ?? '',
    billingCity: customer?.billingCity ?? '',
    billingCountry: customer?.billingCountry || settings.company.country || 'LI',
    siteStreet: customer?.siteStreet ?? '',
    siteZip: customer?.siteZip ?? '',
    siteCity: customer?.siteCity ?? '',
    siteNotes: customer?.siteNotes ?? '',
    issueDate,
    validUntil: addDaysIso(issueDate, 30),
    status: 'draft',
    currency: settings.bank.defaultCurrency,
    notes: '',
    documentLanguage: resolveDocumentLanguage({
      customerLanguage: customer?.documentLanguage,
      defaultLanguage: settings.documentLanguage
    }),
    items: []
  }
}

export function applyCustomerToQuote(quote: QuoteInput, customer: Customer): QuoteInput {
  return {
    ...quote,
    customerId: customer.id,
    billingName: customer.companyName,
    billingStreet: customer.billingStreet,
    billingZip: customer.billingZip,
    billingCity: customer.billingCity,
    billingCountry: customer.billingCountry || quote.billingCountry,
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes,
    documentLanguage: resolveDocumentLanguage({
      customerLanguage: customer.documentLanguage,
      defaultLanguage: quote.documentLanguage
    })
  }
}

export function emptyRecurringTemplate(
  settings: AppSettings,
  customer?: Customer | null
): RecurringTemplateInput {
  const startDate = todayIsoDate()
  return {
    title: '',
    customerId: customer?.id ?? 0,
    siteStreet: customer?.siteStreet ?? '',
    siteZip: customer?.siteZip ?? '',
    siteCity: customer?.siteCity ?? '',
    siteNotes: customer?.siteNotes ?? '',
    interval: 'monthly',
    startDate,
    nextRunDate: startDate,
    endDate: '',
    active: true,
    autoMarkOpen: true,
    currency: settings.bank.defaultCurrency,
    notes: '',
    items: []
  }
}

export function applyCustomerToRecurring(
  template: RecurringTemplateInput,
  customer: Customer
): RecurringTemplateInput {
  return {
    ...template,
    customerId: customer.id,
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes
  }
}
