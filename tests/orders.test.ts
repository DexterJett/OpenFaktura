import { describe, expect, it } from 'vitest'
import { convertOrderToInvoice, createPartialInvoiceFromOrder } from '../src/main/documents'
import { getInvoice } from '../src/main/db/invoicesRepo'
import { createOrder, deleteOrder, getOrder, listOrders, updateOrder } from '../src/main/db/ordersRepo'
import { getSettings, saveSettings } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'
import { seedCustomer } from './fixtures'

function orderInput(customerId: number) {
  return {
    customerId,
    title: 'Unterhaltsreinigung Büro',
    description: 'Wöchentlicher Einsatz',
    orderDate: '2026-03-10',
    plannedServiceDate: '2026-03-12',
    status: 'draft' as const,
    siteStreet: 'Im alten Riet 12',
    siteZip: '9494',
    siteCity: 'Schaan',
    siteNotes: 'Schlüssel beim Hauswart',
    notes: '',
    items: [
      {
        itemType: 'service' as const,
        catalogItemId: null,
        description: 'Unterhaltsreinigung',
        quantity: 3,
        unit: 'Std.',
        unitPrice: 48,
        vatRate: 8.1
      }
    ]
  }
}

describe('orders CRUD and conversion', () => {
  it('creates, searches, updates and deletes orders', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createOrder(db, orderInput(customer.id))

    expect(created.orderNumber).toBe(`AU-${new Date().getFullYear()}-0001`)
    expect(created.siteCity).toBe('Schaan')
    expect(created.items).toHaveLength(1)
    expect(getSettings(db).numberRanges.orders.nextNumber).toBe(2)

    expect(listOrders(db, { query: 'Schaan' })).toHaveLength(1)
    expect(listOrders(db, { status: 'draft' })).toHaveLength(1)

    const updated = updateOrder(db, created.id, {
      ...orderInput(customer.id),
      title: 'Unterhaltsreinigung Büro und Fenster',
      status: 'completed'
    })
    expect(updated.title).toContain('Fenster')
    expect(updated.status).toBe('completed')

    deleteOrder(db, created.id)
    expect(listOrders(db)).toHaveLength(0)
    db.close()
  })

  it('converts an order into a draft invoice and marks the order as invoiced', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const order = createOrder(db, { ...orderInput(customer.id), status: 'completed' })
    const invoice = convertOrderToInvoice(db, order.id)

    expect(invoice.documentType).toBe('invoice')
    expect(invoice.status).toBe('draft')
    expect(invoice.orderId).toBe(order.id)
    expect(invoice.siteCity).toBe('Schaan')
    expect(invoice.items[0]?.description).toBe('Unterhaltsreinigung')
    expect(invoice.billingName).toBe('Alpenreinigung Anstalt')
    expect(getOrder(db, order.id)?.status).toBe('invoiced')
    expect(getInvoice(db, invoice.id)?.invoiceNumber).toMatch(/^RE-/)
    db.close()
  })

  it('creates a partial invoice without closing the order', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const order = createOrder(db, { ...orderInput(customer.id), status: 'in_progress' })
    const invoice = createPartialInvoiceFromOrder(db, order.id)

    expect(invoice.documentType).toBe('partial_invoice')
    expect(invoice.orderId).toBe(order.id)
    expect(getOrder(db, order.id)?.status).toBe('in_progress')
    db.close()
  })

  it('rejects partial invoices when the module is disabled', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const order = createOrder(db, orderInput(customer.id))
    const settings = getSettings(db)
    saveSettings(db, {
      ...settings,
      features: { ...settings.features, partial_and_credit_notes: false }
    })
    expect(() => createPartialInvoiceFromOrder(db, order.id)).toThrow(/deaktiviert/)
    db.close()
  })
})
