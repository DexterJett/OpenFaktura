import { addDaysIso, isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import { calculateDocumentTotals } from '../../shared/domain/documents'
import { effectiveQuoteStatus } from '../../shared/domain/quotes'
import { resolveDocumentLanguage } from '../../shared/i18n/locales'
import type {
  CurrencyCode,
  DocumentLineItemInput,
  Quote,
  QuoteInput,
  QuoteListQuery,
  QuoteStatus
} from '../../shared/types'
import { getCustomer } from './customersRepo'
import type { AppDatabase } from './database'
import { normalizeLineItems, replaceLineItems } from './lineItems'
import { mapDocumentLineItem, mapQuote } from './mappers'
import { allocateUniqueNumber } from './numbering'
import { getSettings } from './settingsRepo'
import { fail } from '../../shared/i18n/fail'

const QUOTE_STATUSES: QuoteStatus[] = ['draft', 'sent', 'accepted', 'rejected', 'expired']
const CURRENCIES: CurrencyCode[] = ['CHF', 'EUR']

function nowIso(): string {
  return new Date().toISOString()
}

const QUOTE_SELECT = `
  SELECT quotes.*, customers.company_name AS customer_name
  FROM quotes
  JOIN customers ON customers.id = quotes.customer_id
`

function loadItems(db: AppDatabase, quoteId: number) {
  return db
    .all<Record<string, unknown>>(
      'SELECT * FROM quote_items WHERE quote_id = ? ORDER BY position ASC, id ASC',
      [quoteId]
    )
    .map(mapDocumentLineItem)
}

function mapQuoteRow(db: AppDatabase, row: Record<string, unknown>): Quote {
  const quote = mapQuote(row, loadItems(db, Number(row.id)))
  return { ...quote, status: effectiveQuoteStatus(quote) }
}

export function refreshExpiredQuotes(db: AppDatabase, today: string = todayIsoDate()): number {
  db.run(
    `UPDATE quotes
     SET status = 'expired', updated_at = ?
     WHERE status = 'sent' AND valid_until != '' AND valid_until < ?`,
    [nowIso(), today]
  )
  db.run(
    `UPDATE quotes
     SET status = 'sent', updated_at = ?
     WHERE status = 'expired' AND (valid_until = '' OR valid_until >= ?)`,
    [nowIso(), today]
  )
  db.persist()
  const row = db.get<{ count: number }>(`SELECT COUNT(*) AS count FROM quotes WHERE status = 'expired'`)
  return Number(row?.count ?? 0)
}

function normalizeInput(db: AppDatabase, input: QuoteInput): QuoteInput {
  const customer = getCustomer(db, input.customerId)
  if (!customer) {
    fail('errors.chooseCustomer')
  }
  if (!QUOTE_STATUSES.includes(input.status)) {
    fail('errors.quoteStatusInvalid')
  }
  if (!CURRENCIES.includes(input.currency)) {
    fail('errors.invalidCurrency')
  }

  const issueDate = input.issueDate.trim() || todayIsoDate()
  if (!isIsoDate(issueDate)) {
    fail('errors.quoteDateInvalid')
  }
  const validUntil = input.validUntil.trim() || addDaysIso(issueDate, 30)
  if (!isIsoDate(validUntil)) {
    fail('errors.quoteValidUntilInvalid')
  }

  return {
    customerId: input.customerId,
    billingName: input.billingName.trim() || customer.companyName,
    billingStreet: input.billingStreet.trim(),
    billingZip: input.billingZip.trim(),
    billingCity: input.billingCity.trim(),
    billingCountry: input.billingCountry.trim() || customer.billingCountry || 'LI',
    siteStreet: input.siteStreet.trim(),
    siteZip: input.siteZip.trim(),
    siteCity: input.siteCity.trim(),
    siteNotes: input.siteNotes.trim(),
    issueDate,
    validUntil,
    status: input.status,
    currency: input.currency,
    notes: input.notes.trim(),
    documentLanguage: resolveDocumentLanguage({
      explicit: input.documentLanguage,
      customerLanguage: customer.documentLanguage,
      defaultLanguage: getSettings(db).documentLanguage
    }),
    items: normalizeLineItems(input.items)
  }
}

function totalsFor(db: AppDatabase, items: DocumentLineItemInput[], currency: CurrencyCode, vatMode = getSettings(db).vat.vatMode) {
  const settings = getSettings(db)
  return calculateDocumentTotals(items, {
    vatMode,
    currency,
    roundFiveRappen: settings.bank.roundFiveRappen
  })
}

export function listQuotes(db: AppDatabase, query: QuoteListQuery = {}): Quote[] {
  refreshExpiredQuotes(db)
  const clauses: string[] = []
  const params: string[] = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(quotes.quote_number LIKE ? OR quotes.billing_name LIKE ? OR customers.company_name LIKE ?
        OR quotes.billing_city LIKE ? OR quotes.site_city LIKE ? OR quotes.site_street LIKE ?)`
    )
    params.push(like, like, like, like, like, like)
  }
  if (query.status) {
    clauses.push('quotes.status = ?')
    params.push(query.status)
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `${QUOTE_SELECT} ${where} ORDER BY quotes.issue_date DESC, quotes.id DESC`,
      params
    )
    .map((row) => mapQuoteRow(db, row))
}

export function getQuote(db: AppDatabase, id: number): Quote | undefined {
  refreshExpiredQuotes(db)
  const row = db.get<Record<string, unknown>>(`${QUOTE_SELECT} WHERE quotes.id = ?`, [id])
  return row ? mapQuoteRow(db, row) : undefined
}

function getQuoteWithoutRefresh(db: AppDatabase, id: number): Quote | undefined {
  const row = db.get<Record<string, unknown>>(`${QUOTE_SELECT} WHERE quotes.id = ?`, [id])
  return row ? mapQuoteRow(db, row) : undefined
}

export function createQuote(db: AppDatabase, input: QuoteInput): Quote {
  const data = normalizeInput(db, input)
  const settings = getSettings(db)
  const vatMode = settings.vat.vatMode
  const totals = totalsFor(db, data.items, data.currency, vatMode)

  return db.transaction(() => {
    const quoteNumber = allocateUniqueNumber(db, 'quotes', 'quotes', 'quote_number')
    const timestamp = nowIso()
    db.run(
      `INSERT INTO quotes (
        quote_number, customer_id, billing_name, billing_street, billing_zip, billing_city, billing_country,
        site_street, site_zip, site_city, site_notes, issue_date, valid_until, status, currency, vat_mode,
        subtotal, vat_total, grand_total, notes, document_language, converted_order_id, converted_invoice_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quoteNumber,
        data.customerId,
        data.billingName,
        data.billingStreet,
        data.billingZip,
        data.billingCity,
        data.billingCountry,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.issueDate,
        data.validUntil,
        data.status,
        data.currency,
        vatMode,
        totals.net,
        totals.vatTotal,
        totals.payable,
        data.notes,
        data.documentLanguage ?? 'de',
        null,
        null,
        timestamp,
        timestamp
      ]
    )
    const created = db.get<{ id: number }>('SELECT id FROM quotes WHERE quote_number = ?', [quoteNumber])
    if (!created) {
      fail('errors.quoteSaveFailed')
    }
    replaceLineItems(db, 'quote_items', 'quote_id', created.id, data.items)
    const quote = getQuoteWithoutRefresh(db, created.id)
    if (!quote) {
      fail('errors.quoteSaveFailed')
    }
    return quote
  })
}

export function updateQuote(db: AppDatabase, id: number, input: QuoteInput): Quote {
  const existing = getQuote(db, id)
  if (!existing) {
    fail('errors.quoteNotFound')
  }
  if (existing.status === 'accepted' || existing.convertedOrderId || existing.convertedInvoiceId) {
    fail('errors.quoteLocked')
  }
  const data = normalizeInput(db, input)
  const totals = totalsFor(db, data.items, data.currency, existing.vatMode)
  return db.transaction(() => {
    db.run(
      `UPDATE quotes SET
        customer_id = ?, billing_name = ?, billing_street = ?, billing_zip = ?, billing_city = ?, billing_country = ?,
        site_street = ?, site_zip = ?, site_city = ?, site_notes = ?,
        issue_date = ?, valid_until = ?, status = ?, currency = ?,
        subtotal = ?, vat_total = ?, grand_total = ?, notes = ?, document_language = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.customerId,
        data.billingName,
        data.billingStreet,
        data.billingZip,
        data.billingCity,
        data.billingCountry,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.issueDate,
        data.validUntil,
        data.status,
        data.currency,
        totals.net,
        totals.vatTotal,
        totals.payable,
        data.notes,
        data.documentLanguage ?? existing.documentLanguage,
        nowIso(),
        id
      ]
    )
    replaceLineItems(db, 'quote_items', 'quote_id', id, data.items)
    const updated = getQuoteWithoutRefresh(db, id)
    if (!updated) {
      fail('errors.quoteUpdateFailed')
    }
    return updated
  })
}

export function markQuoteAccepted(
  db: AppDatabase,
  id: number,
  conversion: { orderId?: number | null; invoiceId?: number | null }
): Quote {
  db.run(
    `UPDATE quotes SET
      status = 'accepted',
      converted_order_id = COALESCE(?, converted_order_id),
      converted_invoice_id = COALESCE(?, converted_invoice_id),
      updated_at = ?
     WHERE id = ?`,
    [conversion.orderId ?? null, conversion.invoiceId ?? null, nowIso(), id]
  )
  const updated = getQuoteWithoutRefresh(db, id)
  if (!updated) {
    fail('errors.quoteUpdateFailed')
  }
  return updated
}

export function deleteQuote(db: AppDatabase, id: number): void {
  const existing = getQuote(db, id)
  if (!existing) {
    fail('errors.quoteNotFound')
  }
  if (existing.status === 'accepted' || existing.convertedOrderId || existing.convertedInvoiceId) {
    fail('errors.quoteConvertedDelete')
  }
  db.transaction(() => {
    db.run('DELETE FROM quote_items WHERE quote_id = ?', [id])
    db.run('DELETE FROM quotes WHERE id = ?', [id])
  })
}

export function quoteItemsAsInput(quote: Quote): DocumentLineItemInput[] {
  return quote.items.map((item) => ({
    itemType: item.itemType,
    catalogItemId: item.catalogItemId,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    vatRate: item.vatRate
  }))
}

export function countQuotes(db: AppDatabase): number {
  const row = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM quotes')
  return Number(row?.count ?? 0)
}
