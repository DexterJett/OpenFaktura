import { addDaysIso, todayIsoDate } from '../shared/domain/dates'
import { defaultVatRate, lineFromCatalogItem } from '../shared/domain/documents'
import {
  InvoiceImportError,
  parseInvoiceImportFile,
  type InvoiceImportDocument,
  type InvoiceImportInvoice,
  type InvoiceImportItem
} from '../shared/domain/invoiceImport'
import { td } from '../shared/i18n/document'
import { resolveDocumentLanguage } from '../shared/i18n/locales'
import { t } from '../shared/i18n/translate'
import type { CatalogItem, Customer, DocumentLineItemInput, Invoice, InvoiceInput } from '../shared/types'
import type { AppDatabase } from './db/database'
import { listCatalogItems } from './db/catalogRepo'
import { listCustomers } from './db/customersRepo'
import { createInvoice, findInvoiceByExternalId } from './db/invoicesRepo'
import { getSettings } from './db/settingsRepo'

export interface InvoiceImportCreateResult {
  created: Invoice[]
  skipped: Array<{ externalId: string; invoiceNumber: string }>
}

function equalsIgnoreCase(left: string, right: string): boolean {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase()
}

export function resolveImportCustomer(db: AppDatabase, invoice: InvoiceImportInvoice, invoiceIndex: number): Customer {
  const customers = listCustomers(db)
  if (invoice.customer.number) {
    const matches = customers.filter((customer) => equalsIgnoreCase(customer.customerNumber, invoice.customer.number ?? ''))
    if (matches.length === 1) {
      return matches[0]
    }
    if (matches.length > 1) {
      throw new InvoiceImportError(
        t('errors.importCustomerAmbiguous', { invoice: invoiceIndex, value: invoice.customer.number })
      )
    }
    throw new InvoiceImportError(
      t('errors.importCustomerNumberNotFound', { invoice: invoiceIndex, number: invoice.customer.number })
    )
  }

  const name = invoice.customer.name ?? ''
  const matches = customers.filter((customer) => equalsIgnoreCase(customer.companyName, name))
  if (matches.length === 1) {
    return matches[0]
  }
  if (matches.length > 1) {
    throw new InvoiceImportError(t('errors.importCustomerAmbiguous', { invoice: invoiceIndex, value: name }))
  }
  throw new InvoiceImportError(t('errors.importCustomerNameNotFound', { invoice: invoiceIndex, name }))
}

function findCatalogBySku(items: CatalogItem[], sku: string): CatalogItem[] {
  return items.filter((item) => item.sku && equalsIgnoreCase(item.sku, sku))
}

function resolveImportItem(
  catalog: CatalogItem[],
  item: InvoiceImportItem,
  invoiceIndex: number,
  itemIndex: number,
  vatMode: ReturnType<typeof getSettings>['vat']['vatMode'],
  fallbackVat: number
): DocumentLineItemInput {
  if (item.catalogSku) {
    const matches = findCatalogBySku(catalog, item.catalogSku)
    if (matches.length > 1) {
      throw new InvoiceImportError(
        t('errors.importSkuAmbiguous', { invoice: invoiceIndex, item: itemIndex, sku: item.catalogSku })
      )
    }
    if (matches.length === 1) {
      const fromCatalog = lineFromCatalogItem(matches[0], vatMode)
      const unit = item.unit ?? fromCatalog.unit
      return {
        ...fromCatalog,
        description: item.description && item.description !== item.catalogSku ? item.description : fromCatalog.description,
        quantity: item.quantity,
        unit,
        unitPrice: item.unitPrice ?? fromCatalog.unitPrice,
        vatRate: vatMode === 'not_vat_liable' ? 0 : (item.vatRate ?? fromCatalog.vatRate)
      }
    }
    const skuLooksExplicit = !item.description || item.description !== item.catalogSku
    if (skuLooksExplicit) {
      throw new InvoiceImportError(
        t('errors.importSkuNotFound', { invoice: invoiceIndex, item: itemIndex, sku: item.catalogSku })
      )
    }
  }

  const description = (item.description ?? item.catalogSku ?? '').trim()
  if (!description) {
    throw new InvoiceImportError(
      t('errors.importItemDescriptionRequired', { invoice: invoiceIndex, item: itemIndex })
    )
  }
  if (item.unitPrice == null) {
    throw new InvoiceImportError(t('errors.importPriceRequired', { invoice: invoiceIndex, item: itemIndex }))
  }

  return {
    itemType: 'service',
    catalogItemId: null,
    description,
    quantity: item.quantity,
    unit: item.unit?.trim() || '',
    unitPrice: item.unitPrice,
    vatRate: vatMode === 'not_vat_liable' ? 0 : (item.vatRate ?? fallbackVat)
  }
}

function composeNotes(invoice: InvoiceImportInvoice, language: ReturnType<typeof resolveDocumentLanguage>): string {
  const parts: string[] = []
  if (invoice.title) {
    parts.push(invoice.title)
  }
  if (invoice.introText) {
    parts.push(invoice.introText)
  }
  if (invoice.serviceDate) {
    parts.push(`${td(language, 'import.servicePeriodLabel')}: ${invoice.serviceDate}`)
  }
  if (invoice.footerText) {
    parts.push(invoice.footerText)
  }
  return parts.join('\n\n')
}

export function buildInvoiceInputFromImport(
  db: AppDatabase,
  invoice: InvoiceImportInvoice,
  invoiceIndex: number
): InvoiceInput {
  const settings = getSettings(db)
  const customer = resolveImportCustomer(db, invoice, invoiceIndex)
  const catalog = listCatalogItems(db)
  const fallbackVat = defaultVatRate(settings)
  const language = resolveDocumentLanguage({
    explicit: invoice.language,
    customerLanguage: customer.documentLanguage,
    defaultLanguage: settings.documentLanguage
  })
  const issueDate = invoice.date || todayIsoDate()
  const dueDays = invoice.dueDays ?? (settings.bank.defaultPaymentTermsDays || 30)
  const items = invoice.items.map((item, index) =>
    resolveImportItem(catalog, item, invoiceIndex, index + 1, settings.vat.vatMode, fallbackVat)
  )

  return {
    documentType: 'invoice',
    orderId: null,
    relatedInvoiceId: null,
    customerId: customer.id,
    billingName: customer.companyName,
    billingStreet: customer.billingStreet,
    billingZip: customer.billingZip,
    billingCity: customer.billingCity,
    billingCountry: customer.billingCountry || settings.company.country || 'LI',
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes,
    issueDate,
    dueDate: addDaysIso(issueDate, dueDays),
    paidDate: '',
    status: 'draft',
    currency: settings.bank.defaultCurrency,
    notes: composeNotes(invoice, language),
    documentLanguage: language,
    externalId: invoice.externalId ?? '',
    items
  }
}

export function importInvoiceDocument(db: AppDatabase, document: InvoiceImportDocument): InvoiceImportCreateResult {
  const created: Invoice[] = []
  const skipped: Array<{ externalId: string; invoiceNumber: string }> = []
  const seenExternalIds = new Set<string>()

  db.transaction(() => {
    document.invoices.forEach((invoice, index) => {
      const invoiceIndex = index + 1
      const externalId = invoice.externalId?.trim() ?? ''
      if (externalId) {
        if (seenExternalIds.has(externalId)) {
          throw new InvoiceImportError(t('errors.importDuplicateExternalIdInFile', { id: externalId }))
        }
        seenExternalIds.add(externalId)
        const existing = findInvoiceByExternalId(db, externalId)
        if (existing) {
          skipped.push({ externalId, invoiceNumber: existing.invoiceNumber })
          return
        }
      }

      const input = buildInvoiceInputFromImport(db, invoice, invoiceIndex)
      const saved = createInvoice(db, input)
      if (saved.status !== 'draft') {
        throw new InvoiceImportError(t('errors.importMustStayDraft'))
      }
      created.push(saved)
    })
  })

  return { created, skipped }
}

export function importInvoiceFileContents(db: AppDatabase, fileName: string, contents: string): InvoiceImportCreateResult {
  const document = parseInvoiceImportFile(fileName, contents)
  return importInvoiceDocument(db, document)
}

export function importErrorMessage(error: unknown): string {
  if (error instanceof InvoiceImportError) {
    return error.message
  }
  if (error instanceof Error && error.message) {
    return error.message.replace(/^Error invoking remote method '[^']+': Error: /, '')
  }
  return t('errors.importUnknown')
}
