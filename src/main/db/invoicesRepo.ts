import { addDaysIso, isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import { calculateDocumentTotals } from '../../shared/domain/documents'
import { effectiveInvoiceStatus } from '../../shared/domain/overdue'
import type {
  CurrencyCode,
  DocumentLineItemInput,
  Invoice,
  InvoiceDocumentType,
  InvoiceInput,
  InvoiceListQuery,
  InvoiceStatus
} from '../../shared/types'
import { buildPaymentReference } from '../qrReference'
import { getCustomer } from './customersRepo'
import type { AppDatabase } from './database'
import { normalizeLineItems, replaceLineItems } from './lineItems'
import { mapDocumentLineItem, mapInvoice } from './mappers'
import { allocateUniqueNumber } from './numbering'
import { getOrder } from './ordersRepo'
import { getSettings } from './settingsRepo'

const DOCUMENT_TYPES: InvoiceDocumentType[] = ['invoice', 'partial_invoice', 'credit_note']
const INVOICE_STATUSES: InvoiceStatus[] = ['draft', 'open', 'paid', 'overdue', 'canceled']
const CURRENCIES: CurrencyCode[] = ['CHF', 'EUR']

function nowIso(): string {
  return new Date().toISOString()
}

const INVOICE_SELECT = `
  SELECT invoices.*,
         customers.company_name AS customer_name,
         orders.order_number AS order_number,
         related.invoice_number AS related_invoice_number
  FROM invoices
  JOIN customers ON customers.id = invoices.customer_id
  LEFT JOIN orders ON orders.id = invoices.order_id
  LEFT JOIN invoices AS related ON related.id = invoices.related_invoice_id
`

function loadItems(db: AppDatabase, invoiceId: number) {
  return db
    .all<Record<string, unknown>>(
      'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY position ASC, id ASC',
      [invoiceId]
    )
    .map(mapDocumentLineItem)
}

function mapInvoiceRow(db: AppDatabase, row: Record<string, unknown>): Invoice {
  const invoice = mapInvoice(row, loadItems(db, Number(row.id)))
  return { ...invoice, status: effectiveInvoiceStatus(invoice) }
}

export function refreshOverdueInvoices(db: AppDatabase, today: string = todayIsoDate()): number {
  db.run(
    `UPDATE invoices
     SET status = 'overdue', updated_at = ?
     WHERE status = 'open' AND due_date != '' AND due_date < ?`,
    [nowIso(), today]
  )
  db.run(
    `UPDATE invoices
     SET status = 'open', updated_at = ?
     WHERE status = 'overdue' AND (due_date = '' OR due_date >= ?)`,
    [nowIso(), today]
  )
  db.persist()
  const row = db.get<{ count: number }>(
    `SELECT COUNT(*) AS count FROM invoices
     WHERE status = 'overdue' AND document_type != 'credit_note'`
  )
  return Number(row?.count ?? 0)
}

function normalizeInput(db: AppDatabase, input: InvoiceInput, existing?: Invoice): InvoiceInput {
  const customer = getCustomer(db, input.customerId)
  if (!customer) {
    throw new Error('Bitte wählen Sie einen Kunden.')
  }
  if (!DOCUMENT_TYPES.includes(input.documentType)) {
    throw new Error('Ungültiger Belegtyp.')
  }
  if (!INVOICE_STATUSES.includes(input.status)) {
    throw new Error('Ungültiger Rechnungsstatus.')
  }
  if (!CURRENCIES.includes(input.currency)) {
    throw new Error('Ungültige Währung.')
  }
  if (input.orderId && !getOrder(db, input.orderId)) {
    throw new Error('Der verknüpfte Auftrag wurde nicht gefunden.')
  }
  if (input.relatedInvoiceId) {
    const related = getInvoice(db, input.relatedInvoiceId)
    if (!related) {
      throw new Error('Die verknüpfte Rechnung wurde nicht gefunden.')
    }
  }

  const settings = getSettings(db)
  const issueDate = input.issueDate.trim() || todayIsoDate()
  if (!isIsoDate(issueDate)) {
    throw new Error('Rechnungsdatum ist ungültig.')
  }
  const dueDate =
    input.dueDate.trim() || addDaysIso(issueDate, settings.bank.defaultPaymentTermsDays || 30)
  if (!isIsoDate(dueDate)) {
    throw new Error('Fälligkeitsdatum ist ungültig.')
  }
  const paidDate = input.paidDate.trim()
  if (paidDate && !isIsoDate(paidDate)) {
    throw new Error('Zahlungsdatum ist ungültig.')
  }

  return {
    documentType: existing?.documentType ?? input.documentType,
    orderId: input.orderId,
    relatedInvoiceId: input.relatedInvoiceId,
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
    dueDate,
    paidDate,
    status: input.status,
    currency: input.currency,
    notes: input.notes.trim(),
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

export function listInvoices(db: AppDatabase, query: InvoiceListQuery = {}): Invoice[] {
  refreshOverdueInvoices(db)
  const clauses: string[] = []
  const params: string[] = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(invoices.invoice_number LIKE ? OR invoices.billing_name LIKE ? OR customers.company_name LIKE ?
        OR orders.order_number LIKE ? OR invoices.billing_city LIKE ?)`
    )
    params.push(like, like, like, like, like)
  }
  if (query.status) {
    clauses.push('invoices.status = ?')
    params.push(query.status)
  }
  if (query.documentType) {
    clauses.push('invoices.document_type = ?')
    params.push(query.documentType)
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `${INVOICE_SELECT} ${where} ORDER BY invoices.issue_date DESC, invoices.id DESC`,
      params
    )
    .map((row) => mapInvoiceRow(db, row))
}

export function getInvoice(db: AppDatabase, id: number): Invoice | undefined {
  refreshOverdueInvoices(db)
  const row = db.get<Record<string, unknown>>(`${INVOICE_SELECT} WHERE invoices.id = ?`, [id])
  return row ? mapInvoiceRow(db, row) : undefined
}

function getInvoiceWithoutRefresh(db: AppDatabase, id: number): Invoice | undefined {
  const row = db.get<Record<string, unknown>>(`${INVOICE_SELECT} WHERE invoices.id = ?`, [id])
  return row ? mapInvoiceRow(db, row) : undefined
}

export function createInvoice(
  db: AppDatabase,
  input: InvoiceInput,
  options: { vatMode?: Invoice['vatMode'] } = {}
): Invoice {
  const data = normalizeInput(db, input)
  const settings = getSettings(db)
  const vatMode = options.vatMode ?? settings.vat.vatMode
  const totals = totalsFor(db, data.items, data.currency, vatMode)
  const rangeKey = data.documentType === 'credit_note' ? 'credit_notes' : 'invoices'

  return db.transaction(() => {
    const invoiceNumber = allocateUniqueNumber(db, rangeKey, 'invoices', 'invoice_number')
    const timestamp = nowIso()
    db.run(
      `INSERT INTO invoices (
        invoice_number, document_type, order_id, related_invoice_id, customer_id,
        billing_name, billing_street, billing_zip, billing_city, billing_country,
        site_street, site_zip, site_city, site_notes,
        issue_date, due_date, paid_date, status, currency, vat_mode,
        subtotal, vat_total, grand_total, qr_reference, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoiceNumber,
        data.documentType,
        data.orderId,
        data.relatedInvoiceId,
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
        data.dueDate,
        data.paidDate,
        data.status,
        data.currency,
        vatMode,
        totals.net,
        totals.vatTotal,
        totals.payable,
        '',
        data.notes,
        timestamp,
        timestamp
      ]
    )
    const created = db.get<{ id: number }>('SELECT id FROM invoices WHERE invoice_number = ?', [
      invoiceNumber
    ])
    if (!created) {
      throw new Error('Rechnung konnte nicht gespeichert werden.')
    }
    replaceLineItems(db, 'invoice_items', 'invoice_id', created.id, data.items)
    const qrReference = buildPaymentReference(settings, invoiceNumber, created.id)
    db.run('UPDATE invoices SET qr_reference = ? WHERE id = ?', [qrReference, created.id])
    const invoice = getInvoiceWithoutRefresh(db, created.id)
    if (!invoice) {
      throw new Error('Rechnung konnte nicht gespeichert werden.')
    }
    return invoice
  })
}

export function updateInvoice(db: AppDatabase, id: number, input: InvoiceInput): Invoice {
  const existing = getInvoice(db, id)
  if (!existing) {
    throw new Error('Rechnung wurde nicht gefunden.')
  }
  if (existing.status === 'paid' || existing.status === 'canceled') {
    throw new Error('Bezahlte oder stornierte Rechnungen können nicht mehr bearbeitet werden.')
  }
  const data = normalizeInput(db, input, existing)
  const totals = totalsFor(db, data.items, data.currency, existing.vatMode)
  return db.transaction(() => {
    db.run(
      `UPDATE invoices SET
        order_id = ?, related_invoice_id = ?, customer_id = ?,
        billing_name = ?, billing_street = ?, billing_zip = ?, billing_city = ?, billing_country = ?,
        site_street = ?, site_zip = ?, site_city = ?, site_notes = ?,
        issue_date = ?, due_date = ?, paid_date = ?, status = ?, currency = ?,
        subtotal = ?, vat_total = ?, grand_total = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.orderId,
        data.relatedInvoiceId,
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
        data.dueDate,
        data.paidDate,
        data.status,
        data.currency,
        totals.net,
        totals.vatTotal,
        totals.payable,
        data.notes,
        nowIso(),
        id
      ]
    )
    replaceLineItems(db, 'invoice_items', 'invoice_id', id, data.items)
    const updated = getInvoiceWithoutRefresh(db, id)
    if (!updated) {
      throw new Error('Rechnung konnte nicht aktualisiert werden.')
    }
    return updated
  })
}

export function markInvoiceOpen(db: AppDatabase, id: number): Invoice {
  const existing = getInvoice(db, id)
  if (!existing) {
    throw new Error('Rechnung wurde nicht gefunden.')
  }
  if (existing.status !== 'draft') {
    throw new Error('Nur Entwürfe können als offen markiert werden.')
  }
  db.run(`UPDATE invoices SET status = 'open', updated_at = ? WHERE id = ?`, [nowIso(), id])
  db.persist()
  const updated = getInvoice(db, id)
  if (!updated) {
    throw new Error('Rechnung konnte nicht aktualisiert werden.')
  }
  return updated
}

export function markInvoicePaid(db: AppDatabase, id: number, paidDate?: string): Invoice {
  const existing = getInvoice(db, id)
  if (!existing) {
    throw new Error('Rechnung wurde nicht gefunden.')
  }
  if (existing.status === 'canceled') {
    throw new Error('Stornierte Rechnungen können nicht als bezahlt markiert werden.')
  }
  const date = (paidDate ?? '').trim() || todayIsoDate()
  if (!isIsoDate(date)) {
    throw new Error('Zahlungsdatum ist ungültig.')
  }
  db.run(`UPDATE invoices SET status = 'paid', paid_date = ?, updated_at = ? WHERE id = ?`, [
    date,
    nowIso(),
    id
  ])
  db.persist()
  const updated = getInvoice(db, id)
  if (!updated) {
    throw new Error('Rechnung konnte nicht aktualisiert werden.')
  }
  return updated
}

export function cancelInvoice(db: AppDatabase, id: number): Invoice {
  const existing = getInvoice(db, id)
  if (!existing) {
    throw new Error('Rechnung wurde nicht gefunden.')
  }
  if (existing.status === 'paid') {
    throw new Error('Bezahlte Rechnungen bitte über eine Gutschrift korrigieren.')
  }
  db.run(`UPDATE invoices SET status = 'canceled', updated_at = ? WHERE id = ?`, [nowIso(), id])
  db.run('UPDATE time_entries SET billed_invoice_id = NULL, updated_at = ? WHERE billed_invoice_id = ?', [
    nowIso(),
    id
  ])
  db.persist()
  const updated = getInvoice(db, id)
  if (!updated) {
    throw new Error('Rechnung konnte nicht storniert werden.')
  }
  return updated
}

export function deleteInvoice(db: AppDatabase, id: number): void {
  const existing = getInvoice(db, id)
  if (!existing) {
    throw new Error('Rechnung wurde nicht gefunden.')
  }
  if (existing.status !== 'draft') {
    throw new Error('Nur Entwürfe können gelöscht werden.')
  }
  const related = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM invoices WHERE related_invoice_id = ?',
    [id]
  )
  if (Number(related?.count ?? 0) > 0) {
    throw new Error('Rechnung kann nicht gelöscht werden, weil Folgebelege existieren.')
  }
  db.transaction(() => {
    db.run('UPDATE time_entries SET billed_invoice_id = NULL, updated_at = ? WHERE billed_invoice_id = ?', [
      nowIso(),
      id
    ])
    db.run('DELETE FROM dunning_notices WHERE invoice_id = ?', [id])
    db.run('DELETE FROM invoice_items WHERE invoice_id = ?', [id])
    db.run('DELETE FROM invoices WHERE id = ?', [id])
  })
}

export function invoiceItemsAsInput(invoice: Invoice): DocumentLineItemInput[] {
  return invoice.items.map((item) => ({
    itemType: item.itemType,
    catalogItemId: item.catalogItemId,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    vatRate: item.vatRate
  }))
}

export function countOpenInvoices(db: AppDatabase): number {
  refreshOverdueInvoices(db)
  const row = db.get<{ count: number }>(
    `SELECT COUNT(*) AS count FROM invoices
     WHERE status IN ('open', 'overdue') AND document_type != 'credit_note'`
  )
  return Number(row?.count ?? 0)
}

export function countOverdueInvoices(db: AppDatabase): number {
  return refreshOverdueInvoices(db)
}

export function sumPaidRevenue(db: AppDatabase): number {
  const paid = db.get<{ total: number }>(
    `SELECT COALESCE(SUM(grand_total), 0) AS total FROM invoices
     WHERE status = 'paid' AND document_type IN ('invoice', 'partial_invoice')`
  )
  const credits = db.get<{ total: number }>(
    `SELECT COALESCE(SUM(grand_total), 0) AS total FROM invoices
     WHERE status = 'paid' AND document_type = 'credit_note'`
  )
  return Number(paid?.total ?? 0) - Number(credits?.total ?? 0)
}
