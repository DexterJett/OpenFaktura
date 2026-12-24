import { isIsoDate, todayIsoDate } from '../../shared/domain/dates'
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
    throw new Error('Mindestens eine Position ist erforderlich.')
  }
  return items.map((item, index) => {
    const description = item.description.trim()
    if (!description) {
      throw new Error(`Position ${index + 1}: Bezeichnung ist erforderlich.`)
    }
    const quantity = Number(item.quantity)
    if (!Number.isFinite(quantity) || quantity < 0) {
      throw new Error(`Position ${index + 1}: Menge ist ungültig.`)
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
    throw new Error('Bitte wählen Sie einen Kunden.')
  }
  if (!KINDS.includes(input.documentKind)) {
    throw new Error('Ungültige Belegart.')
  }
  if (!STATUSES.includes(input.status)) {
    throw new Error('Ungültiger Status.')
  }
  if (input.orderId) {
    const order = getOrder(db, input.orderId)
    if (!order) {
      throw new Error('Der verknüpfte Auftrag wurde nicht gefunden.')
    }
    if (order.customerId !== input.customerId) {
      throw new Error('Der Auftrag gehört nicht zum gewählten Kunden.')
    }
  }
  const title = input.title.trim()
  if (!title) {
    throw new Error('Titel ist erforderlich.')
  }
  const serviceDate = input.serviceDate.trim() || todayIsoDate()
  if (!isIsoDate(serviceDate)) {
    throw new Error('Einsatzdatum ist ungültig.')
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
        signed_by_customer, signed_by_staff, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        timestamp,
        timestamp
      ]
    )
    const created = db.get<{ id: number }>('SELECT id FROM work_reports WHERE report_number = ?', [
      reportNumber
    ])
    if (!created) {
      throw new Error('Arbeitsrapport konnte nicht gespeichert werden.')
    }
    replaceItems(db, created.id, data.items)
    const report = getWorkReport(db, created.id)
    if (!report) {
      throw new Error('Arbeitsrapport konnte nicht gespeichert werden.')
    }
    return report
  })
}

export function updateWorkReport(db: AppDatabase, id: number, input: WorkReportInput): WorkReport {
  const existing = getWorkReport(db, id)
  if (!existing) {
    throw new Error('Arbeitsrapport wurde nicht gefunden.')
  }
  if (existing.status === 'signed') {
    throw new Error('Unterschriebene Rapporte können nicht mehr bearbeitet werden.')
  }
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    db.run(
      `UPDATE work_reports SET
        document_kind = ?, customer_id = ?, order_id = ?, service_date = ?,
        billing_name = ?, billing_street = ?, billing_zip = ?, billing_city = ?, billing_country = ?,
        site_street = ?, site_zip = ?, site_city = ?, site_notes = ?,
        title = ?, summary = ?, notes = ?, signed_by_customer = ?, signed_by_staff = ?,
        status = ?, updated_at = ?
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
        nowIso(),
        id
      ]
    )
    replaceItems(db, id, data.items)
    const updated = getWorkReport(db, id)
    if (!updated) {
      throw new Error('Arbeitsrapport konnte nicht aktualisiert werden.')
    }
    return updated
  })
}

export function deleteWorkReport(db: AppDatabase, id: number): void {
  const existing = getWorkReport(db, id)
  if (!existing) {
    throw new Error('Arbeitsrapport wurde nicht gefunden.')
  }
  if (existing.status === 'signed') {
    throw new Error('Unterschriebene Rapporte können nicht gelöscht werden.')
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
    throw new Error('Auftrag wurde nicht gefunden.')
  }
  const items = order.items
    .filter((item) => item.description.trim())
    .map((item) => ({
      description: item.description,
      quantity: item.quantity || 1,
      unit: item.unit
    }))
  if (!items.length) {
    throw new Error('Der Auftrag enthält keine übernehmbaren Positionen.')
  }
  return items
}
