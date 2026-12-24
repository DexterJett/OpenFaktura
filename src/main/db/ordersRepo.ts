import { isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import type { DocumentLineItemInput, Order, OrderInput, OrderListQuery, OrderStatus } from '../../shared/types'
import { getCustomer } from './customersRepo'
import type { AppDatabase } from './database'
import { normalizeLineItems, replaceLineItems } from './lineItems'
import { mapDocumentLineItem, mapOrder } from './mappers'
import { allocateUniqueNumber } from './numbering'

const ORDER_STATUSES: OrderStatus[] = ['draft', 'in_progress', 'completed', 'invoiced', 'canceled']

function nowIso(): string {
  return new Date().toISOString()
}

function loadItems(db: AppDatabase, orderId: number) {
  return db
    .all<Record<string, unknown>>(
      'SELECT * FROM order_items WHERE order_id = ? ORDER BY position ASC, id ASC',
      [orderId]
    )
    .map(mapDocumentLineItem)
}

function mapOrderRow(db: AppDatabase, row: Record<string, unknown>): Order {
  return mapOrder(row, loadItems(db, Number(row.id)))
}

const ORDER_SELECT = `
  SELECT orders.*, customers.company_name AS customer_name
  FROM orders
  JOIN customers ON customers.id = orders.customer_id
`

function normalizeInput(db: AppDatabase, input: OrderInput): OrderInput {
  if (!getCustomer(db, input.customerId)) {
    throw new Error('Bitte wählen Sie einen Kunden.')
  }
  const title = input.title.trim()
  if (!title) {
    throw new Error('Auftragstitel ist erforderlich.')
  }
  if (!ORDER_STATUSES.includes(input.status)) {
    throw new Error('Ungültiger Auftragsstatus.')
  }
  const orderDate = input.orderDate.trim() || todayIsoDate()
  if (!isIsoDate(orderDate)) {
    throw new Error('Auftragsdatum ist ungültig.')
  }
  const plannedServiceDate = input.plannedServiceDate.trim()
  if (plannedServiceDate && !isIsoDate(plannedServiceDate)) {
    throw new Error('Geplantes Einsatzdatum ist ungültig.')
  }

  return {
    customerId: input.customerId,
    title,
    description: input.description.trim(),
    orderDate,
    plannedServiceDate,
    status: input.status,
    siteStreet: input.siteStreet.trim(),
    siteZip: input.siteZip.trim(),
    siteCity: input.siteCity.trim(),
    siteNotes: input.siteNotes.trim(),
    notes: input.notes.trim(),
    items: normalizeLineItems(input.items)
  }
}

export function listOrders(db: AppDatabase, query: OrderListQuery = {}): Order[] {
  const clauses: string[] = []
  const params: string[] = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(orders.order_number LIKE ? OR orders.title LIKE ? OR orders.description LIKE ?
        OR customers.company_name LIKE ? OR orders.site_city LIKE ? OR orders.site_street LIKE ?)`
    )
    params.push(like, like, like, like, like, like)
  }
  if (query.status) {
    clauses.push('orders.status = ?')
    params.push(query.status)
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `${ORDER_SELECT} ${where} ORDER BY orders.order_date DESC, orders.id DESC`,
      params
    )
    .map((row) => mapOrderRow(db, row))
}

export function getOrder(db: AppDatabase, id: number): Order | undefined {
  const row = db.get<Record<string, unknown>>(`${ORDER_SELECT} WHERE orders.id = ?`, [id])
  return row ? mapOrderRow(db, row) : undefined
}

export function createOrder(db: AppDatabase, input: OrderInput): Order {
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    const orderNumber = allocateUniqueNumber(db, 'orders', 'orders', 'order_number')
    const timestamp = nowIso()
    db.run(
      `INSERT INTO orders (
        order_number, customer_id, title, description, order_date, planned_service_date, status,
        site_street, site_zip, site_city, site_notes, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        data.customerId,
        data.title,
        data.description,
        data.orderDate,
        data.plannedServiceDate,
        data.status,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.notes,
        timestamp,
        timestamp
      ]
    )
    const created = db.get<{ id: number }>('SELECT id FROM orders WHERE order_number = ?', [orderNumber])
    if (!created) {
      throw new Error('Auftrag konnte nicht gespeichert werden.')
    }
    replaceLineItems(db, 'order_items', 'order_id', created.id, data.items)
    const order = getOrder(db, created.id)
    if (!order) {
      throw new Error('Auftrag konnte nicht gespeichert werden.')
    }
    return order
  })
}

export function updateOrder(db: AppDatabase, id: number, input: OrderInput): Order {
  const existing = getOrder(db, id)
  if (!existing) {
    throw new Error('Auftrag wurde nicht gefunden.')
  }
  if (existing.status === 'invoiced') {
    throw new Error('Abgerechnete Aufträge können nicht mehr bearbeitet werden.')
  }
  const data = normalizeInput(db, input)
  return db.transaction(() => {
    db.run(
      `UPDATE orders SET
        customer_id = ?, title = ?, description = ?, order_date = ?, planned_service_date = ?, status = ?,
        site_street = ?, site_zip = ?, site_city = ?, site_notes = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        data.customerId,
        data.title,
        data.description,
        data.orderDate,
        data.plannedServiceDate,
        data.status,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.notes,
        nowIso(),
        id
      ]
    )
    replaceLineItems(db, 'order_items', 'order_id', id, data.items)
    const updated = getOrder(db, id)
    if (!updated) {
      throw new Error('Auftrag konnte nicht aktualisiert werden.')
    }
    return updated
  })
}

export function setOrderStatus(db: AppDatabase, id: number, status: OrderStatus): void {
  db.run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', [status, nowIso(), id])
}

export function deleteOrder(db: AppDatabase, id: number): void {
  const existing = getOrder(db, id)
  if (!existing) {
    throw new Error('Auftrag wurde nicht gefunden.')
  }
  const linked = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM invoices WHERE order_id = ?', [id])
  if (Number(linked?.count ?? 0) > 0) {
    throw new Error('Auftrag kann nicht gelöscht werden, weil bereits Rechnungen dazu existieren.')
  }
  const timeEntries = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM time_entries WHERE order_id = ?',
    [id]
  )
  if (Number(timeEntries?.count ?? 0) > 0) {
    throw new Error('Auftrag kann nicht gelöscht werden, weil Zeiteinträge dazu existieren.')
  }
  const workReports = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM work_reports WHERE order_id = ?',
    [id]
  )
  if (Number(workReports?.count ?? 0) > 0) {
    throw new Error('Auftrag kann nicht gelöscht werden, weil Arbeitsrapporte dazu existieren.')
  }
  db.transaction(() => {
    db.run('DELETE FROM order_items WHERE order_id = ?', [id])
    db.run('DELETE FROM orders WHERE id = ?', [id])
  })
}

export function countOrders(db: AppDatabase): number {
  const row = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM orders')
  return Number(row?.count ?? 0)
}

export function orderItemsAsInput(order: Order): DocumentLineItemInput[] {
  return order.items.map((item) => ({
    itemType: item.itemType,
    catalogItemId: item.catalogItemId,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    vatRate: item.vatRate
  }))
}
