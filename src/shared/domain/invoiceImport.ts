import { isIsoDate, todayIsoDate } from './dates'
import { isHourUnit } from './quantity'
import { isAppLocale, type AppLocale } from '../i18n/locales'
import { t, type TranslationKey, type TranslationParams } from '../i18n/translate'

export const INVOICE_IMPORT_VERSION = 1

export interface InvoiceImportCustomerRef {
  number?: string
  name?: string
}

export interface InvoiceImportItem {
  catalogSku?: string
  description?: string
  quantity: number
  unit?: string
  unitPrice?: number
  vatRate?: number
}

export interface InvoiceImportInvoice {
  externalId?: string
  customer: InvoiceImportCustomerRef
  date: string
  serviceDate?: string
  dueDays?: number
  language?: AppLocale
  title?: string
  introText?: string
  footerText?: string
  items: InvoiceImportItem[]
}

export interface InvoiceImportDocument {
  version: number
  invoices: InvoiceImportInvoice[]
}

export class InvoiceImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvoiceImportError'
  }
}

function failImport(key: TranslationKey, params?: TranslationParams): never {
  throw new InvoiceImportError(t(key, params))
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }
  return value as Record<string, unknown>
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim()
}

function parseDecimal(raw: unknown, invoiceIndex: number, itemIndex: number, field: string): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      failImport('errors.importNumberInvalid', { invoice: invoiceIndex, item: itemIndex, field })
    }
    return raw
  }
  const text = readString(raw).replace(/\s/g, '').replace(',', '.')
  if (!text) {
    failImport('errors.importNumberInvalid', { invoice: invoiceIndex, item: itemIndex, field })
  }
  const value = Number(text)
  if (!Number.isFinite(value)) {
    failImport('errors.importNumberInvalid', { invoice: invoiceIndex, item: itemIndex, field })
  }
  return value
}

export function parseImportQuantity(
  raw: unknown,
  unit: string,
  invoiceIndex: number,
  itemIndex: number
): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) {
      failImport('errors.importQuantityInvalid', { invoice: invoiceIndex, item: itemIndex })
    }
    return raw
  }

  const text = readString(raw)
  if (!text) {
    failImport('errors.importQuantityRequired', { invoice: invoiceIndex, item: itemIndex })
  }

  const hoursMatch = /^(\d+):([0-5]?\d)$/.exec(text)
  if (hoursMatch) {
    if (unit && !isHourUnit(unit)) {
      failImport('errors.importHoursNeedHourUnit', { invoice: invoiceIndex, item: itemIndex, unit })
    }
    const hours = Number(hoursMatch[1])
    const minutes = Number(hoursMatch[2])
    return hours + minutes / 60
  }

  return parseDecimal(text, invoiceIndex, itemIndex, 'quantity')
}

function parseCustomer(raw: unknown, invoiceIndex: number): InvoiceImportCustomerRef {
  const record = asRecord(raw)
  if (!record) {
    failImport('errors.importCustomerRequired', { invoice: invoiceIndex })
  }
  const number = readString(record.number ?? record.nummer ?? record.Kundennummer)
  const name = readString(record.name ?? record.kunde ?? record.Kunde)
  if (!number && !name) {
    failImport('errors.importCustomerRequired', { invoice: invoiceIndex })
  }
  return {
    ...(number ? { number } : {}),
    ...(name ? { name } : {})
  }
}

function parseItem(raw: unknown, invoiceIndex: number, itemIndex: number): InvoiceImportItem {
  const record = asRecord(raw)
  if (!record) {
    failImport('errors.importItemInvalid', { invoice: invoiceIndex, item: itemIndex })
  }

  const catalogSku = readString(record.catalogSku ?? record.sku ?? record.artikelNr ?? record['Artikel-Nr'])
  const description = readString(record.description ?? record.beschreibung ?? record.Beschreibung)
  const unit = readString(record.unit ?? record.einheit ?? record.Einheit)
  if (!catalogSku && !description) {
    failImport('errors.importItemDescriptionRequired', { invoice: invoiceIndex, item: itemIndex })
  }

  const quantityRaw = record.quantity ?? record.menge ?? record.Menge
  const quantity = parseImportQuantity(quantityRaw, unit, invoiceIndex, itemIndex)
  const resolvedUnit = unit || (typeof quantityRaw === 'string' && /^\d+:[0-5]?\d$/.test(quantityRaw.trim()) ? 'Std.' : '')
  if (quantity < 0) {
    failImport('errors.importQuantityInvalid', { invoice: invoiceIndex, item: itemIndex })
  }

  const item: InvoiceImportItem = { quantity }
  if (catalogSku) {
    item.catalogSku = catalogSku
  }
  if (description) {
    item.description = description
  }
  if (resolvedUnit) {
    item.unit = resolvedUnit
  }
  if (record.unitPrice != null || record.preis != null || record.Preis != null) {
    item.unitPrice = parseDecimal(record.unitPrice ?? record.preis ?? record.Preis, invoiceIndex, itemIndex, 'unitPrice')
  }
  if (record.vatRate != null || record.mwst != null || record.MWST != null) {
    item.vatRate = parseDecimal(record.vatRate ?? record.mwst ?? record.MWST, invoiceIndex, itemIndex, 'vatRate')
  }
  return item
}

function parseInvoice(raw: unknown, invoiceIndex: number): InvoiceImportInvoice {
  const record = asRecord(raw)
  if (!record) {
    failImport('errors.importInvoiceInvalid', { invoice: invoiceIndex })
  }

  const itemsRaw = record.items ?? record.positionen ?? record.Positionen
  if (!Array.isArray(itemsRaw) || itemsRaw.length === 0) {
    failImport('errors.importItemsRequired', { invoice: invoiceIndex })
  }

  const dateRaw = readString(record.date ?? record.datum ?? record.Datum)
  const date = dateRaw || todayIsoDate()
  if (!isIsoDate(date)) {
    failImport('errors.importDateInvalid', { invoice: invoiceIndex, date })
  }

  const languageRaw = readString(record.language ?? record.sprache ?? record.Sprache)
  if (languageRaw && !isAppLocale(languageRaw)) {
    failImport('errors.importLanguageInvalid', { invoice: invoiceIndex, language: languageRaw })
  }

  let dueDays: number | undefined
  if (record.dueDays != null || record.zahlungsziel != null) {
    dueDays = parseDecimal(record.dueDays ?? record.zahlungsziel, invoiceIndex, 0, 'dueDays')
    if (!Number.isInteger(dueDays) || dueDays < 0) {
      failImport('errors.importDueDaysInvalid', { invoice: invoiceIndex })
    }
  }

  const invoice: InvoiceImportInvoice = {
    customer: parseCustomer(record.customer ?? record.kunde ?? record.Kunde, invoiceIndex),
    date,
    items: itemsRaw.map((item, index) => parseItem(item, invoiceIndex, index + 1))
  }

  const externalId = readString(record.externalId ?? record.externeId)
  if (externalId) {
    invoice.externalId = externalId
  }
  const serviceDate = readString(
    record.serviceDate ?? record.Leistungszeitraum ?? record.leistungszeitraum ?? record.servicePeriod
  )
  if (serviceDate) {
    invoice.serviceDate = serviceDate
  }
  if (dueDays != null) {
    invoice.dueDays = dueDays
  }
  if (languageRaw && isAppLocale(languageRaw)) {
    invoice.language = languageRaw
  }
  const title = readString(record.title ?? record.titel ?? record.Titel)
  if (title) {
    invoice.title = title
  }
  const introText = readString(record.introText ?? record.einleitung)
  if (introText) {
    invoice.introText = introText
  }
  const footerText = readString(record.footerText ?? record.fusszeile)
  if (footerText) {
    invoice.footerText = footerText
  }
  return invoice
}

export function parseInvoiceImportJson(raw: string): InvoiceImportDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(stripBom(raw))
  } catch {
    failImport('errors.importJsonInvalid')
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      failImport('errors.importInvoicesRequired')
    }
    return {
      version: INVOICE_IMPORT_VERSION,
      invoices: parsed.map((invoice, index) => parseInvoice(invoice, index + 1))
    }
  }

  const record = asRecord(parsed)
  if (!record) {
    failImport('errors.importJsonInvalid')
  }

  const version = record.version == null ? INVOICE_IMPORT_VERSION : Number(record.version)
  if (version !== INVOICE_IMPORT_VERSION) {
    failImport('errors.importVersionUnsupported', { version: String(record.version ?? '') })
  }

  const invoicesRaw = record.invoices ?? record.rechnungen
  if (record.invoices == null && record.rechnungen == null && record.customer) {
    return { version, invoices: [parseInvoice(record, 1)] }
  }
  if (!Array.isArray(invoicesRaw) || invoicesRaw.length === 0) {
    failImport('errors.importInvoicesRequired')
  }

  return {
    version,
    invoices: invoicesRaw.map((invoice, index) => parseInvoice(invoice, index + 1))
  }
}

export function stripBom(value: string): string {
  return value.charCodeAt(0) === 0xfeff ? value.slice(1) : value
}

function detectDelimiter(headerLine: string): ',' | ';' {
  let commas = 0
  let semicolons = 0
  let inQuotes = false
  for (const char of headerLine) {
    if (char === '"') {
      inQuotes = !inQuotes
      continue
    }
    if (inQuotes) {
      continue
    }
    if (char === ',') {
      commas += 1
    }
    if (char === ';') {
      semicolons += 1
    }
  }
  return semicolons >= commas ? ';' : ','
}

export function parseCsvRows(raw: string): string[][] {
  const text = stripBom(raw).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (!text.trim()) {
    failImport('errors.importCsvEmpty')
  }
  const firstLine = text.split('\n').find((line) => line.trim()) ?? ''
  const delimiter = detectDelimiter(firstLine)
  const rows: string[][] = []
  let current = ''
  let row: string[] = []
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]
    if (inQuotes) {
      if (char === '"' && next === '"') {
        current += '"'
        index += 1
      } else if (char === '"') {
        inQuotes = false
      } else {
        current += char
      }
      continue
    }
    if (char === '"') {
      inQuotes = true
      continue
    }
    if (char === delimiter) {
      row.push(current.trim())
      current = ''
      continue
    }
    if (char === '\n') {
      row.push(current.trim())
      current = ''
      if (row.some((cell) => cell)) {
        rows.push(row)
      }
      row = []
      continue
    }
    current += char
  }
  row.push(current.trim())
  if (row.some((cell) => cell)) {
    rows.push(row)
  }
  return rows
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_./]+/g, ' ')
    .replace(/\s+/g, ' ')
}

const CSV_HEADERS: Record<string, string[]> = {
  invoice: ['rechnung', 'invoice', 'gruppe', 'group', 'rechnungsgruppe'],
  customerNumber: ['kundennummer', 'customer number', 'customer no', 'customer_number', 'kdnr', 'kd-nr'],
  customerName: ['kunde', 'customer', 'kundenname', 'customer name', 'name'],
  customerEither: ['kundennummer oder kunde', 'customer number or customer', 'kunde oder kundennummer'],
  date: ['datum', 'date', 'rechnungsdatum'],
  serviceDate: ['leistungszeitraum', 'service date', 'service period', 'zeitraum'],
  skuOrDescription: [
    'artikel-nr oder beschreibung',
    'artikel nr oder beschreibung',
    'sku or description',
    'artikel-nr',
    'artikel nr',
    'sku',
    'beschreibung',
    'description'
  ],
  sku: ['artikel-nr', 'artikel nr', 'sku', 'catalogsku', 'catalog sku'],
  description: ['beschreibung', 'description', 'text'],
  quantity: ['menge', 'quantity', 'qty'],
  unit: ['einheit', 'unit'],
  price: ['preis', 'price', 'unit price', 'einzelpreis', 'unitprice'],
  vatRate: ['mwst', 'vat', 'vat rate', 'mwst-satz'],
  externalId: ['externe id', 'external id', 'externalid', 'external_id']
}

function headerIndex(headers: string[], keys: string[]): number {
  const normalized = headers.map(normalizeHeader)
  for (const key of keys) {
    const index = normalized.indexOf(normalizeHeader(key))
    if (index >= 0) {
      return index
    }
  }
  return -1
}

function cell(row: string[], index: number): string {
  return index >= 0 ? (row[index] ?? '').trim() : ''
}

export function parseInvoiceImportCsv(raw: string): InvoiceImportDocument {
  const rows = parseCsvRows(raw)
  if (rows.length < 2) {
    failImport('errors.importCsvEmpty')
  }

  const headers = rows[0] ?? []
  const invoiceIdx = headerIndex(headers, CSV_HEADERS.invoice)
  const customerNumberIdx = headerIndex(headers, CSV_HEADERS.customerNumber)
  const customerNameIdx = headerIndex(headers, CSV_HEADERS.customerName)
  const customerEitherIdx = headerIndex(headers, CSV_HEADERS.customerEither)
  const dateIdx = headerIndex(headers, CSV_HEADERS.date)
  const serviceDateIdx = headerIndex(headers, CSV_HEADERS.serviceDate)
  const skuOrDescriptionIdx = headerIndex(headers, CSV_HEADERS.skuOrDescription)
  const skuIdx = headerIndex(headers, CSV_HEADERS.sku)
  const descriptionIdx = headerIndex(headers, CSV_HEADERS.description)
  const quantityIdx = headerIndex(headers, CSV_HEADERS.quantity)
  const unitIdx = headerIndex(headers, CSV_HEADERS.unit)
  const priceIdx = headerIndex(headers, CSV_HEADERS.price)
  const vatIdx = headerIndex(headers, CSV_HEADERS.vatRate)
  const externalIdIdx = headerIndex(headers, CSV_HEADERS.externalId)

  if (quantityIdx < 0) {
    failImport('errors.importCsvMissingColumn', { column: 'Menge' })
  }
  if (customerNumberIdx < 0 && customerNameIdx < 0 && customerEitherIdx < 0) {
    failImport('errors.importCsvMissingColumn', { column: 'Kundennummer oder Kunde' })
  }
  if (skuOrDescriptionIdx < 0 && skuIdx < 0 && descriptionIdx < 0) {
    failImport('errors.importCsvMissingColumn', { column: 'Artikel-Nr oder Beschreibung' })
  }

  const groups = new Map<string, InvoiceImportInvoice>()
  const order: string[] = []

  rows.slice(1).forEach((row, rowOffset) => {
    const line = rowOffset + 2
    const invoiceKey = cell(row, invoiceIdx) || `zeile-${line}`
    const unit = cell(row, unitIdx)
    const quantityRaw = cell(row, quantityIdx)
    const quantity = parseImportQuantity(quantityRaw, unit, order.length + 1, 1)
    const resolvedUnit = unit || (/^\d+:[0-5]?\d$/.test(quantityRaw) ? 'Std.' : '')

    let catalogSku = ''
    let description = ''
    if (skuIdx >= 0 && cell(row, skuIdx)) {
      catalogSku = cell(row, skuIdx)
      description = cell(row, descriptionIdx)
    } else if (descriptionIdx >= 0 && cell(row, descriptionIdx) && skuIdx < 0) {
      description = cell(row, descriptionIdx)
    } else {
      const combined = cell(row, skuOrDescriptionIdx)
      if (combined) {
        catalogSku = combined
        description = combined
      }
    }

    if (!catalogSku && !description) {
      failImport('errors.importItemDescriptionRequired', { invoice: order.length + 1, item: 1 })
    }

    const customerNumber = cell(row, customerNumberIdx)
    const customerName = cell(row, customerNameIdx)
    const customerEither = cell(row, customerEitherIdx)
    const customer: InvoiceImportCustomerRef = {}
    if (customerNumber) {
      customer.number = customerNumber
    } else if (customerName) {
      customer.name = customerName
    } else if (customerEither) {
      if (/^[A-Za-z]{1,6}-?\d+$/i.test(customerEither) || /^\d+$/.test(customerEither)) {
        customer.number = customerEither
      } else {
        customer.name = customerEither
      }
    }
    if (!customer.number && !customer.name) {
      failImport('errors.importCustomerRequired', { invoice: order.length + 1 })
    }

    const dateRaw = cell(row, dateIdx)
    const isoDate = dateRaw ? normalizeCsvDate(dateRaw, order.length + 1) : todayIsoDate()

    const item: InvoiceImportItem = { quantity }
    if (catalogSku && catalogSku === description) {
      item.catalogSku = catalogSku
      item.description = description
    } else {
      if (catalogSku) {
        item.catalogSku = catalogSku
      }
      if (description) {
        item.description = description
      }
    }
    if (resolvedUnit) {
      item.unit = resolvedUnit
    }
    const priceRaw = cell(row, priceIdx)
    if (priceRaw) {
      item.unitPrice = parseDecimal(priceRaw, order.length + 1, 1, 'unitPrice')
    }
    const vatRaw = cell(row, vatIdx)
    if (vatRaw) {
      item.vatRate = parseDecimal(vatRaw, order.length + 1, 1, 'vatRate')
    }

    const existing = groups.get(invoiceKey)
    if (!existing) {
      const invoice: InvoiceImportInvoice = {
        customer,
        date: isoDate,
        items: [item]
      }
      const serviceDate = cell(row, serviceDateIdx)
      if (serviceDate) {
        invoice.serviceDate = serviceDate
      }
      const externalId = cell(row, externalIdIdx)
      if (externalId) {
        invoice.externalId = externalId
      }
      groups.set(invoiceKey, invoice)
      order.push(invoiceKey)
      return
    }

    existing.items.push(item)
  })

  return {
    version: INVOICE_IMPORT_VERSION,
    invoices: order.map((key, index) => {
      const invoice = groups.get(key)
      if (!invoice) {
        failImport('errors.importInvoiceInvalid', { invoice: index + 1 })
      }
      return invoice
    })
  }
}

function normalizeCsvDate(value: string, invoiceIndex: number): string {
  if (isIsoDate(value)) {
    return value
  }
  const match = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(value)
  if (!match) {
    failImport('errors.importDateInvalid', { invoice: invoiceIndex, date: value })
  }
  const day = match[1].padStart(2, '0')
  const month = match[2].padStart(2, '0')
  const iso = `${match[3]}-${month}-${day}`
  if (!isIsoDate(iso)) {
    failImport('errors.importDateInvalid', { invoice: invoiceIndex, date: value })
  }
  return iso
}

export function parseInvoiceImportFile(fileName: string, contents: string): InvoiceImportDocument {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.json')) {
    return parseInvoiceImportJson(contents)
  }
  if (lower.endsWith('.csv')) {
    return parseInvoiceImportCsv(contents)
  }
  failImport('errors.importUnsupportedType', { name: fileName })
}

export function sampleInvoiceImportJson(): string {
  return `${JSON.stringify(
    {
      version: 1,
      invoices: [
        {
          externalId: 'beispiel-2026-001',
          customer: { number: 'K-0001' },
          date: '2026-12-15',
          serviceDate: 'Dezember 2026',
          dueDays: 30,
          title: 'Unterhaltsreinigung Dezember',
          introText: 'Vielen Dank für Ihren Auftrag.',
          items: [
            {
              catalogSku: 'REIN-STD',
              quantity: '36:30'
            },
            {
              description: 'Verbrauchsmaterial',
              quantity: 1,
              unit: 'Pauschale',
              unitPrice: 25,
              vatRate: 8.1
            }
          ]
        }
      ]
    },
    null,
    2
  )}\n`
}

export function sampleInvoiceImportCsv(): string {
  return [
    'Rechnung;Kundennummer oder Kunde;Datum;Leistungszeitraum;Artikel-Nr oder Beschreibung;Menge;Einheit;Preis',
    'R-100;K-0001;2026-12-15;Dezember 2026;REIN-STD;36:30;Std.;',
    'R-100;K-0001;2026-12-15;Dezember 2026;Verbrauchsmaterial;1;Pauschale;25,00'
  ].join('\r\n') + '\r\n'
}
