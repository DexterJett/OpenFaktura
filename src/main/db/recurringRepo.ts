import { isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import { isRecurringDue } from '../../shared/domain/recurring'
import type {
  CurrencyCode,
  DocumentLineItemInput,
  RecurringInterval,
  RecurringTemplate,
  RecurringTemplateInput,
  RecurringTemplateListQuery
} from '../../shared/types'
import { getCustomer } from './customersRepo'
import type { AppDatabase } from './database'
import { normalizeLineItems, replaceLineItems } from './lineItems'
import { mapDocumentLineItem, mapRecurringTemplate } from './mappers'

const INTERVALS: RecurringInterval[] = ['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly']
const CURRENCIES: CurrencyCode[] = ['CHF', 'EUR']

function nowIso(): string {
  return new Date().toISOString()
}

const TEMPLATE_SELECT = `
  SELECT recurring_templates.*, customers.company_name AS customer_name
  FROM recurring_templates
  JOIN customers ON customers.id = recurring_templates.customer_id
`

function loadItems(db: AppDatabase, templateId: number) {
  return db
    .all<Record<string, unknown>>(
      'SELECT * FROM recurring_template_items WHERE template_id = ? ORDER BY position ASC, id ASC',
      [templateId]
    )
    .map(mapDocumentLineItem)
}

function mapTemplateRow(db: AppDatabase, row: Record<string, unknown>): RecurringTemplate {
  return mapRecurringTemplate(row, loadItems(db, Number(row.id)))
}

function normalizeInput(db: AppDatabase, input: RecurringTemplateInput): RecurringTemplateInput {
  if (!getCustomer(db, input.customerId)) {
    throw new Error('Bitte wählen Sie einen Kunden.')
  }
  const title = input.title.trim()
  if (!title) {
    throw new Error('Titel ist erforderlich.')
  }
  if (!INTERVALS.includes(input.interval)) {
    throw new Error('Ungültiges Intervall.')
  }
  if (!CURRENCIES.includes(input.currency)) {
    throw new Error('Ungültige Währung.')
  }
  const startDate = input.startDate.trim() || todayIsoDate()
  if (!isIsoDate(startDate)) {
    throw new Error('Startdatum ist ungültig.')
  }
  const nextRunDate = input.nextRunDate.trim() || startDate
  if (!isIsoDate(nextRunDate)) {
    throw new Error('Nächstes Ausführungsdatum ist ungültig.')
  }
  const endDate = input.endDate.trim()
  if (endDate && !isIsoDate(endDate)) {
    throw new Error('Enddatum ist ungültig.')
  }
  if (endDate && endDate < startDate) {
    throw new Error('Das Enddatum darf nicht vor dem Startdatum liegen.')
  }

  return {
    title,
    customerId: input.customerId,
    siteStreet: input.siteStreet.trim(),
    siteZip: input.siteZip.trim(),
    siteCity: input.siteCity.trim(),
    siteNotes: input.siteNotes.trim(),
    interval: input.interval,
    startDate,
    nextRunDate,
    endDate,
    active: Boolean(input.active),
    autoMarkOpen: Boolean(input.autoMarkOpen),
    currency: input.currency,
    notes: input.notes.trim(),
    items: normalizeLineItems(input.items)
  }
}

export function listRecurringTemplates(
  db: AppDatabase,
  query: RecurringTemplateListQuery = {}
): RecurringTemplate[] {
  const clauses: string[] = []
  const params: Array<string | number> = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(recurring_templates.title LIKE ? OR customers.company_name LIKE ?
        OR recurring_templates.site_city LIKE ? OR recurring_templates.site_street LIKE ?)`
    )
    params.push(like, like, like, like)
  }
  if (query.active === true) {
    clauses.push('recurring_templates.active = 1')
  } else if (query.active === false) {
    clauses.push('recurring_templates.active = 0')
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `${TEMPLATE_SELECT} ${where} ORDER BY recurring_templates.next_run_date ASC, recurring_templates.id DESC`,
      params
    )
    .map((row) => mapTemplateRow(db, row))
}

export function getRecurringTemplate(db: AppDatabase, id: number): RecurringTemplate | undefined {
  const row = db.get<Record<string, unknown>>(`${TEMPLATE_SELECT} WHERE recurring_templates.id = ?`, [id])
  return row ? mapTemplateRow(db, row) : undefined
}

export function createRecurringTemplate(db: AppDatabase, input: RecurringTemplateInput): RecurringTemplate {
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    const timestamp = nowIso()
    db.run(
      `INSERT INTO recurring_templates (
        title, customer_id, site_street, site_zip, site_city, site_notes,
        interval, start_date, next_run_date, end_date, active, auto_mark_open, currency, notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.title,
        data.customerId,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.interval,
        data.startDate,
        data.nextRunDate,
        data.endDate,
        data.active ? 1 : 0,
        data.autoMarkOpen ? 1 : 0,
        data.currency,
        data.notes,
        timestamp,
        timestamp
      ]
    )
    const created = db.get<{ id: number }>('SELECT MAX(id) AS id FROM recurring_templates')
    if (!created) {
      throw new Error('Vorlage konnte nicht gespeichert werden.')
    }
    replaceLineItems(db, 'recurring_template_items', 'template_id', created.id, data.items)
    const template = getRecurringTemplate(db, created.id)
    if (!template) {
      throw new Error('Vorlage konnte nicht gespeichert werden.')
    }
    return template
  })
}

export function updateRecurringTemplate(
  db: AppDatabase,
  id: number,
  input: RecurringTemplateInput
): RecurringTemplate {
  const existing = getRecurringTemplate(db, id)
  if (!existing) {
    throw new Error('Vorlage wurde nicht gefunden.')
  }
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    db.run(
      `UPDATE recurring_templates SET
        title = ?, customer_id = ?, site_street = ?, site_zip = ?, site_city = ?, site_notes = ?,
        interval = ?, start_date = ?, next_run_date = ?, end_date = ?, active = ?, auto_mark_open = ?,
        currency = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.title,
        data.customerId,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.interval,
        data.startDate,
        data.nextRunDate,
        data.endDate,
        data.active ? 1 : 0,
        data.autoMarkOpen ? 1 : 0,
        data.currency,
        data.notes,
        nowIso(),
        id
      ]
    )
    replaceLineItems(db, 'recurring_template_items', 'template_id', id, data.items)
    const updated = getRecurringTemplate(db, id)
    if (!updated) {
      throw new Error('Vorlage konnte nicht aktualisiert werden.')
    }
    return updated
  })
}

export function setRecurringTemplateActive(db: AppDatabase, id: number, active: boolean): RecurringTemplate {
  const existing = getRecurringTemplate(db, id)
  if (!existing) {
    throw new Error('Vorlage wurde nicht gefunden.')
  }
  db.run('UPDATE recurring_templates SET active = ?, updated_at = ? WHERE id = ?', [
    active ? 1 : 0,
    nowIso(),
    id
  ])
  db.persist()
  const updated = getRecurringTemplate(db, id)
  if (!updated) {
    throw new Error('Vorlage konnte nicht aktualisiert werden.')
  }
  return updated
}

export function advanceRecurringTemplate(
  db: AppDatabase,
  id: number,
  nextRunDate: string,
  active: boolean
): void {
  db.run(
    'UPDATE recurring_templates SET next_run_date = ?, active = ?, updated_at = ? WHERE id = ?',
    [nextRunDate, active ? 1 : 0, nowIso(), id]
  )
}

export function deleteRecurringTemplate(db: AppDatabase, id: number): void {
  const existing = getRecurringTemplate(db, id)
  if (!existing) {
    throw new Error('Vorlage wurde nicht gefunden.')
  }
  db.transaction(() => {
    db.run('DELETE FROM recurring_template_items WHERE template_id = ?', [id])
    db.run('DELETE FROM recurring_templates WHERE id = ?', [id])
  })
}

export function recurringItemsAsInput(template: RecurringTemplate): DocumentLineItemInput[] {
  return template.items.map((item) => ({
    itemType: item.itemType,
    catalogItemId: item.catalogItemId,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    vatRate: item.vatRate
  }))
}

export function listDueRecurringTemplates(
  db: AppDatabase,
  today: string = todayIsoDate()
): RecurringTemplate[] {
  return listRecurringTemplates(db, { active: true }).filter((template) => isRecurringDue(template, today))
}

export function countDueRecurringTemplates(db: AppDatabase, today: string = todayIsoDate()): number {
  return listDueRecurringTemplates(db, today).length
}
