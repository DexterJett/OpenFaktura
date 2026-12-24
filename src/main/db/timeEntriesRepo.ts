import { isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import { resolveDurationHours } from '../../shared/domain/timeTracking'
import type {
  TimeBillingStatus,
  TimeEntry,
  TimeEntryInput,
  TimeEntryListQuery
} from '../../shared/types'
import { getCustomer } from './customersRepo'
import type { AppDatabase } from './database'
import { mapTimeEntry } from './mappers'
import { getOrder } from './ordersRepo'
import { getSettings } from './settingsRepo'

function nowIso(): string {
  return new Date().toISOString()
}

const TIME_SELECT = `
  SELECT time_entries.*,
         customers.company_name AS customer_name,
         orders.order_number AS order_number,
         invoices.invoice_number AS billed_invoice_number
  FROM time_entries
  JOIN customers ON customers.id = time_entries.customer_id
  LEFT JOIN orders ON orders.id = time_entries.order_id
  LEFT JOIN invoices ON invoices.id = time_entries.billed_invoice_id
`

function normalizeInput(db: AppDatabase, input: TimeEntryInput): TimeEntryInput {
  if (!getCustomer(db, input.customerId)) {
    throw new Error('Bitte wählen Sie einen Kunden.')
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
  const workDate = input.workDate.trim() || todayIsoDate()
  if (!isIsoDate(workDate)) {
    throw new Error('Arbeitsdatum ist ungültig.')
  }
  const description = input.description.trim()
  if (!description) {
    throw new Error('Bitte eine Beschreibung der Arbeit angeben.')
  }
  const hourlyRate = Number(input.hourlyRate)
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0) {
    throw new Error('Stundensatz ist ungültig.')
  }
  const vatRate = getSettings(db).vat.vatMode === 'not_vat_liable' ? 0 : Number(input.vatRate)
  if (!Number.isFinite(vatRate) || vatRate < 0) {
    throw new Error('MWST-Satz ist ungültig.')
  }

  return {
    customerId: input.customerId,
    orderId: input.orderId && input.orderId > 0 ? input.orderId : null,
    workDate,
    startTime: input.startTime.trim(),
    endTime: input.endTime.trim(),
    durationHours: resolveDurationHours(input),
    hourlyRate,
    vatRate,
    description,
    billable: Boolean(input.billable),
    notes: input.notes.trim()
  }
}

export function listTimeEntries(db: AppDatabase, query: TimeEntryListQuery = {}): TimeEntry[] {
  const clauses: string[] = []
  const params: Array<string | number> = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(time_entries.description LIKE ? OR time_entries.notes LIKE ? OR customers.company_name LIKE ?
        OR orders.order_number LIKE ? OR invoices.invoice_number LIKE ?)`
    )
    params.push(like, like, like, like, like)
  }
  if (query.customerId) {
    clauses.push('time_entries.customer_id = ?')
    params.push(Number(query.customerId))
  }
  if (query.orderId) {
    clauses.push('time_entries.order_id = ?')
    params.push(Number(query.orderId))
  }
  const billingStatus = query.billingStatus as TimeBillingStatus | '' | undefined
  if (billingStatus === 'unbilled') {
    clauses.push('time_entries.billable = 1 AND time_entries.billed_invoice_id IS NULL')
  } else if (billingStatus === 'billed') {
    clauses.push('time_entries.billed_invoice_id IS NOT NULL')
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `${TIME_SELECT} ${where} ORDER BY time_entries.work_date DESC, time_entries.id DESC`,
      params
    )
    .map(mapTimeEntry)
}

export function getTimeEntry(db: AppDatabase, id: number): TimeEntry | undefined {
  const row = db.get<Record<string, unknown>>(`${TIME_SELECT} WHERE time_entries.id = ?`, [id])
  return row ? mapTimeEntry(row) : undefined
}

export function createTimeEntry(db: AppDatabase, input: TimeEntryInput): TimeEntry {
  const data = normalizeInput(db, input)
  const timestamp = nowIso()
  db.run(
    `INSERT INTO time_entries (
      customer_id, order_id, work_date, start_time, end_time, duration_hours, hourly_rate, vat_rate,
      description, billable, billed_invoice_id, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
    [
      data.customerId,
      data.orderId,
      data.workDate,
      data.startTime,
      data.endTime,
      data.durationHours,
      data.hourlyRate,
      data.vatRate,
      data.description,
      data.billable ? 1 : 0,
      data.notes,
      timestamp,
      timestamp
    ]
  )
  db.persist()
  const created = db.get<{ id: number }>('SELECT last_insert_rowid() AS id')
  const entry = created ? getTimeEntry(db, created.id) : undefined
  if (!entry) {
    throw new Error('Zeiteintrag konnte nicht gespeichert werden.')
  }
  return entry
}

export function updateTimeEntry(db: AppDatabase, id: number, input: TimeEntryInput): TimeEntry {
  const existing = getTimeEntry(db, id)
  if (!existing) {
    throw new Error('Zeiteintrag wurde nicht gefunden.')
  }
  if (existing.billedInvoiceId) {
    throw new Error('Abgerechnete Zeiteinträge können nicht mehr bearbeitet werden.')
  }
  const data = normalizeInput(db, input)
  db.run(
    `UPDATE time_entries SET
      customer_id = ?, order_id = ?, work_date = ?, start_time = ?, end_time = ?, duration_hours = ?,
      hourly_rate = ?, vat_rate = ?, description = ?, billable = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.customerId,
      data.orderId,
      data.workDate,
      data.startTime,
      data.endTime,
      data.durationHours,
      data.hourlyRate,
      data.vatRate,
      data.description,
      data.billable ? 1 : 0,
      data.notes,
      nowIso(),
      id
    ]
  )
  db.persist()
  const updated = getTimeEntry(db, id)
  if (!updated) {
    throw new Error('Zeiteintrag konnte nicht aktualisiert werden.')
  }
  return updated
}

export function deleteTimeEntry(db: AppDatabase, id: number): void {
  const existing = getTimeEntry(db, id)
  if (!existing) {
    throw new Error('Zeiteintrag wurde nicht gefunden.')
  }
  if (existing.billedInvoiceId) {
    throw new Error('Abgerechnete Zeiteinträge können nicht gelöscht werden.')
  }
  db.run('DELETE FROM time_entries WHERE id = ?', [id])
  db.persist()
}

export function markTimeEntriesBilled(db: AppDatabase, entryIds: number[], invoiceId: number): void {
  const timestamp = nowIso()
  for (const id of entryIds) {
    db.run('UPDATE time_entries SET billed_invoice_id = ?, updated_at = ? WHERE id = ?', [
      invoiceId,
      timestamp,
      id
    ])
  }
}

export function unbillTimeEntriesForInvoice(db: AppDatabase, invoiceId: number): void {
  db.run('UPDATE time_entries SET billed_invoice_id = NULL, updated_at = ? WHERE billed_invoice_id = ?', [
    nowIso(),
    invoiceId
  ])
}

export function countUnbilledTimeEntries(db: AppDatabase): number {
  const row = db.get<{ count: number }>(
    `SELECT COUNT(*) AS count FROM time_entries
     WHERE billable = 1 AND billed_invoice_id IS NULL`
  )
  return Number(row?.count ?? 0)
}

export function listUnbilledTimeEntriesForCustomer(
  db: AppDatabase,
  customerId: number,
  orderId?: number | null
): TimeEntry[] {
  return listTimeEntries(db, {
    customerId,
    orderId: orderId ?? '',
    billingStatus: 'unbilled'
  })
}
