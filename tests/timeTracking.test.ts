import { describe, expect, it } from 'vitest'
import { createOrder } from '../src/main/db/ordersRepo'
import {
  createTimeEntry,
  deleteTimeEntry,
  getTimeEntry,
  listTimeEntries,
  updateTimeEntry
} from '../src/main/db/timeEntriesRepo'
import { billTimeEntries } from '../src/main/timeBilling'
import { createTestDb } from './helpers'
import { seedCustomer } from './fixtures'

describe('time tracking', () => {
  it('creates, updates, filters and deletes time entries', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const order = createOrder(db, {
      customerId: customer.id,
      title: 'Büroreinigung',
      description: '',
      orderDate: '2026-03-10',
      plannedServiceDate: '',
      status: 'in_progress',
      siteStreet: customer.siteStreet,
      siteZip: customer.siteZip,
      siteCity: customer.siteCity,
      siteNotes: '',
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Unterhalt',
          quantity: 2,
          unit: 'Std.',
          unitPrice: 48,
          vatRate: 8.1
        }
      ]
    })

    const created = createTimeEntry(db, {
      customerId: customer.id,
      orderId: order.id,
      workDate: '2026-03-11',
      startTime: '08:00',
      endTime: '10:30',
      durationHours: 1,
      hourlyRate: 48,
      vatRate: 8.1,
      description: 'Unterhaltsreinigung',
      billable: true,
      notes: 'Fenster inklusive'
    })
    expect(created.durationHours).toBe(2.5)

    const twentyMinutes = createTimeEntry(db, {
      customerId: customer.id,
      orderId: order.id,
      workDate: '2026-03-11',
      startTime: '08:00',
      endTime: '08:20',
      durationHours: 1,
      hourlyRate: 30,
      vatRate: 8.1,
      description: 'Kurzreinigung',
      billable: true,
      notes: ''
    })
    expect(twentyMinutes.durationHours).toBeCloseTo(20 / 60, 10)
    expect(twentyMinutes.durationHours * 30).toBeCloseTo(10, 10)
    expect(created.orderNumber).toBe(order.orderNumber)

    const updated = updateTimeEntry(db, created.id, {
      ...created,
      description: 'Unterhalt und Fenster',
      startTime: '',
      endTime: '',
      durationHours: 3
    })
    expect(updated.durationHours).toBe(3)
    expect(updated.description).toBe('Unterhalt und Fenster')

    expect(listTimeEntries(db, { customerId: customer.id, billingStatus: 'unbilled' })).toHaveLength(2)
    expect(listTimeEntries(db, { orderId: order.id })).toHaveLength(2)

    deleteTimeEntry(db, twentyMinutes.id)
    deleteTimeEntry(db, created.id)
    expect(getTimeEntry(db, created.id)).toBeUndefined()
    db.close()
  })

  it('bills selected entries once and blocks double billing', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const first = createTimeEntry(db, {
      customerId: customer.id,
      orderId: null,
      workDate: '2026-03-11',
      startTime: '',
      endTime: '',
      durationHours: 2,
      hourlyRate: 50,
      vatRate: 8.1,
      description: 'Treppenhaus',
      billable: true,
      notes: ''
    })
    const second = createTimeEntry(db, {
      customerId: customer.id,
      orderId: null,
      workDate: '2026-03-12',
      startTime: '',
      endTime: '',
      durationHours: 1.5,
      hourlyRate: 50,
      vatRate: 8.1,
      description: 'Büro',
      billable: true,
      notes: ''
    })

    const invoice = billTimeEntries(db, { entryIds: [first.id, second.id] })
    expect(invoice.items).toHaveLength(2)
    expect(invoice.items[0]?.unit).toBe('Std.')
    expect(getTimeEntry(db, first.id)?.billedInvoiceId).toBe(invoice.id)
    expect(listTimeEntries(db, { billingStatus: 'billed' })).toHaveLength(2)

    expect(() => billTimeEntries(db, { entryIds: [first.id] })).toThrow(/bereits abgerechnet/)
    expect(() => updateTimeEntry(db, first.id, { ...first, description: 'Nope' })).toThrow(/nicht mehr bearbeitet/)
    db.close()
  })

  it('appends unbilled entries to an existing draft invoice', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const first = createTimeEntry(db, {
      customerId: customer.id,
      orderId: null,
      workDate: '2026-03-11',
      startTime: '',
      endTime: '',
      durationHours: 2,
      hourlyRate: 50,
      vatRate: 8.1,
      description: 'Treppenhaus',
      billable: true,
      notes: ''
    })
    const invoice = billTimeEntries(db, { entryIds: [first.id] })
    const extra = createTimeEntry(db, {
      customerId: customer.id,
      orderId: null,
      workDate: '2026-03-13',
      startTime: '',
      endTime: '',
      durationHours: 1,
      hourlyRate: 50,
      vatRate: 8.1,
      description: 'Nachreinigung',
      billable: true,
      notes: ''
    })
    const updated = billTimeEntries(db, { entryIds: [extra.id], invoiceId: invoice.id })
    expect(updated.items).toHaveLength(2)
    expect(getTimeEntry(db, extra.id)?.billedInvoiceId).toBe(invoice.id)
    db.close()
  })
})
