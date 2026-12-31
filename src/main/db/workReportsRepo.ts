import { isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import { resolveDocumentLanguage } from '../../shared/i18n/locales'
import { getSettings } from './settingsRepo'
import type {
  WorkReport,
  WorkReportInput,
  WorkReportItemInput,
  WorkReportKind,
  WorkReportListQuery,
  WorkReportStatus
} from '../../shared/types'
import { getCustomer } from './customersRepo'
import type { AppDatabase } from './database'
import { mapWorkReport, mapWorkReportItem } from './mappers'
import { allocateUniqueNumber } from './numbering'
import { getOrder } from './ordersRepo'
import { fail } from '../../shared/i18n/fail'

const KINDS: WorkReportKind[] = ['work_report', 'delivery_note']
const STATUSES: WorkReportStatus[] = ['draft', 'completed', 'signed']

function nowIso(): string {
  return new Date().toISOString()
}

const REPORT_SELECT = `
  SELECT work_reports.*,
         customers.company_name AS customer_name,
         orders.order_number AS order_number
  FROM work_reports
  JOIN customers ON customers.id = work_reports.customer_id
  LEFT JOIN orders ON orders.id = work_reports.order_id
`

function loadItems(db: AppDatabase, reportId: number) {
  return db
    .all<Record<string, unknown>>(
      'SELECT * FROM work_report_items WHERE work_report_id = ? ORDER BY position ASC, id ASC',
      [reportId]
    )
    .map(mapWorkReportItem)
}

function mapReportRow(db: AppDatabase, row: Record<string, unknown>): WorkReport {
  return mapWorkReport(row, loadItems(db, Number(row.id)))
}

function normalizeItems(items: WorkReportItemInput[]): WorkReportItemInput[] {
  if (!items.length) {
    fail('errors.lineItemsRequired')
  }
  return items.map((item, index) => {
    const description = item.description.trim()
    if (!description) {
      fail('errors.lineDescriptionRequired', { index: index + 1 })
    }
    const quantity = Number(item.quantity)
    if (!Number.isFinite(quantity) || quantity < 0) {
      fail('errors.lineQuantityInvalid', { index: index + 1 })
    }
    return {
      description,
      quantity,
      unit: item.unit.trim()
    }
  })
}

function replaceItems(db: AppDatabase, reportId: number, items: WorkReportItemInput[]): void {
  db.run('DELETE FROM work_report_items WHERE work_report_id = ?', [reportId])
  items.forEach((item, index) => {
    db.run(
      `INSERT INTO work_report_items (work_report_id, position, description, quantity, unit)
       VALUES (?, ?, ?, ?, ?)`,
      [reportId, index + 1, item.description, item.quantity, item.unit]
    )
  })
}

function normalizeInput(db: AppDatabase, input: WorkReportInput): WorkReportInput {
  const customer = getCustomer(db, input.customerId)
  if (!customer) {
    fail('errors.chooseCustomer')
  }
  if (!KINDS.includes(input.documentKind)) {
    fail('errors.workReportKindInvalid')
  }
  if (!STATUSES.includes(input.status)) {
    fail('errors.workReportStatusInvalid')
  }
  if (input.orderId) {
    const order = getOrder(db, input.orderId)
    if (!order) {
      fail('errors.linkedOrderNotFound')
    }
    if (order.customerId !== input.customerId) {
      fail('errors.orderWrongCustomer')
    }
  }
  const title = input.title.trim()
  if (!title) {
    fail('errors.templateTitleRequired')
  }
  const serviceDate = input.serviceDate.trim() || todayIsoDate()
  if (!isIsoDate(serviceDate)) {
    fail('errors.serviceDateInvalid')
  }

  return {
    documentKind: input.documentKind,
    customerId: input.customerId,
    orderId: input.orderId && input.orderId > 0 ? input.orderId : null,
    serviceDate,
    billingName: input.billingName.trim() || customer.companyName,
    billingStreet: input.billingStreet.trim(),
    billingZip: input.billingZip.trim(),
    billingCity: input.billingCity.trim(),
    billingCountry: input.billingCountry.trim() || customer.billingCountry || 'LI',
    siteStreet: input.siteStreet.trim(),
    siteZip: input.siteZip.trim(),
    siteCity: input.siteCity.trim(),
    siteNotes: input.siteNotes.trim(),
    title,
    summary: input.summary.trim(),
    notes: input.notes.trim(),
    signedByCustomer: input.signedByCustomer.trim(),
    signedByStaff: input.signedByStaff.trim(),
    status: input.status,
    documentLanguage: resolveDocumentLanguage({
      explicit: input.documentLanguage,
      customerLanguage: customer.documentLanguage,
      defaultLanguage: getSettings(db).documentLanguage
    }),
    items: normalizeItems(input.items)
  }
}

export function listWorkReports(db: AppDatabase, query: WorkReportListQuery = {}): WorkReport[] {
  const clauses: string[] = []
  const params: Array<string | number> = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(work_reports.report_number LIKE ? OR work_reports.title LIKE ? OR work_reports.summary LIKE ?
        OR customers.company_name LIKE ? OR work_reports.site_city LIKE ? OR orders.order_number LIKE ?)`
    )
    params.push(like, like, like, like, like, like)
  }
  if (query.status) {
    clauses.push('work_reports.status = ?')
    params.push(query.status)
  }
  if (query.documentKind) {
    clauses.push('work_reports.document_kind = ?')
    params.push(query.documentKind)
  }
  if (query.customerId) {
    clauses.push('work_reports.customer_id = ?')
    params.push(Number(query.customerId))
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `${REPORT_SELECT} ${where} ORDER BY work_reports.service_date DESC, work_reports.id DESC`,
      params
    )
    .map((row) => mapReportRow(db, row))
}

export function getWorkReport(db: AppDatabase, id: number): WorkReport | undefined {
  const row = db.get<Record<string, unknown>>(`${REPORT_SELECT} WHERE work_reports.id = ?`, [id])
  return row ? mapReportRow(db, row) : undefined
}

export function createWorkReport(db: AppDatabase, input: WorkReportInput): WorkReport {
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    const reportNumber = allocateUniqueNumber(db, 'work_reports', 'work_reports', 'report_number')
    const timestamp = nowIso()
    db.run(
      `INSERT INTO work_reports (
        report_number, document_kind, customer_id, order_id, service_date,
        billing_name, billing_street, billing_zip, billing_city, billing_country,
        site_street, site_zip, site_city, site_notes, title, summary, notes,
        signed_by_customer, signed_by_staff, status, document_language, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reportNumber,
        data.documentKind,
        data.customerId,
        data.orderId,
        data.serviceDate,
        data.billingName,
        data.billingStreet,
        data.billingZip,
        data.billingCity,
        data.billingCountry,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.title,
        data.summary,
        data.notes,
        data.signedByCustomer,
        data.signedByStaff,
        data.status,
        data.documentLanguage ?? 'de',
        timestamp,
        timestamp
      ]
    )
    const created = db.get<{ id: number }>('SELECT id FROM work_reports WHERE report_number = ?', [
      reportNumber
    ])
    if (!created) {
      fail('errors.workReportSaveFailed')
    }
    replaceItems(db, created.id, data.items)
    const report = getWorkReport(db, created.id)
    if (!report) {
      fail('errors.workReportSaveFailed')
    }
    return report
  })
}

export function updateWorkReport(db: AppDatabase, id: number, input: WorkReportInput): WorkReport {
  const existing = getWorkReport(db, id)
  if (!existing) {
    fail('errors.workReportNotFound')
  }
  if (existing.status === 'signed') {
    fail('errors.workReportSignedLocked')
  }
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    db.run(
      `UPDATE work_reports SET
        document_kind = ?, customer_id = ?, order_id = ?, service_date = ?,
        billing_name = ?, billing_street = ?, billing_zip = ?, billing_city = ?, billing_country = ?,
        site_street = ?, site_zip = ?, site_city = ?, site_notes = ?,
        title = ?, summary = ?, notes = ?, signed_by_customer = ?, signed_by_staff = ?,
        status = ?, document_language = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.documentKind,
        data.customerId,
        data.orderId,
        data.serviceDate,
        data.billingName,
        data.billingStreet,
        data.billingZip,
        data.billingCity,
        data.billingCountry,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.title,
        data.summary,
        data.notes,
        data.signedByCustomer,
        data.signedByStaff,
        data.status,
        data.documentLanguage ?? existing.documentLanguage,
        nowIso(),
        id
      ]
    )
    replaceItems(db, id, data.items)
    const updated = getWorkReport(db, id)
    if (!updated) {
      fail('errors.workReportUpdateFailed')
    }
    return updated
  })
}

export function deleteWorkReport(db: AppDatabase, id: number): void {
  const existing = getWorkReport(db, id)
  if (!existing) {
    fail('errors.workReportNotFound')
  }
  if (existing.status === 'signed') {
    fail('errors.workReportSignedDelete')
  }
  db.transaction(() => {
    db.run('DELETE FROM work_report_items WHERE work_report_id = ?', [id])
    db.run('DELETE FROM work_reports WHERE id = ?', [id])
  })
}

export function countWorkReports(db: AppDatabase): number {
  const row = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM work_reports')
  return Number(row?.count ?? 0)
}

export function workReportItemsFromOrder(db: AppDatabase, orderId: number): WorkReportItemInput[] {
  const order = getOrder(db, orderId)
  if (!order) {
    fail('errors.orderNotFound')
  }
  const items = order.items
    .filter((item) => item.description.trim())
    .map((item) => ({
      description: item.description,
      quantity: item.quantity || 1,
      unit: item.unit
    }))
  if (!items.length) {
    fail('errors.orderHasNoItems')
  }
  return items
}
