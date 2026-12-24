import { describe, expect, it } from 'vitest'
import { createOrder } from '../src/main/db/ordersRepo'
import { getSettings } from '../src/main/db/settingsRepo'
import { createTimeEntry } from '../src/main/db/timeEntriesRepo'
import {
  createWorkReport,
  deleteWorkReport,
  getWorkReport,
  listWorkReports,
  updateWorkReport
} from '../src/main/db/workReportsRepo'
import { generateWorkReportPdf } from '../src/main/pdf/workReportPdf'
import {
  importWorkReportItemsFromOrder,
  importWorkReportItemsFromTimeEntries
} from '../src/main/workReportImport'
import { createTestDb } from './helpers'
import { seedCompanyForPdf, seedCustomer } from './fixtures'

describe('work reports', () => {
  it('creates, updates, lists and deletes reports', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createWorkReport(db, {
      documentKind: 'work_report',
      customerId: customer.id,
      orderId: null,
      serviceDate: '2026-03-11',
      billingName: customer.companyName,
      billingStreet: customer.billingStreet,
      billingZip: customer.billingZip,
      billingCity: customer.billingCity,
      billingCountry: customer.billingCountry,
      siteStreet: customer.siteStreet,
      siteZip: customer.siteZip,
      siteCity: customer.siteCity,
      siteNotes: customer.siteNotes,
      title: 'Reinigungsrapport',
      summary: 'Unterhalt',
      notes: '',
      signedByCustomer: '',
      signedByStaff: '',
      status: 'draft',
      items: [{ description: 'Bodenreinigung', quantity: 2, unit: 'Std.' }]
    })
    expect(created.reportNumber).toMatch(/^AR-/)
    expect(created.siteCity).toBe('Schaan')

    const updated = updateWorkReport(db, created.id, {
      ...created,
      status: 'completed',
      items: [
        { description: 'Bodenreinigung', quantity: 2, unit: 'Std.' },
        { description: 'Fenster', quantity: 1, unit: 'Pauschale' }
      ]
    })
    expect(updated.items).toHaveLength(2)
    expect(listWorkReports(db, { status: 'completed' })).toHaveLength(1)

    deleteWorkReport(db, created.id)
    expect(getWorkReport(db, created.id)).toBeUndefined()
    db.close()
  })

  it('imports order items and time entries and generates a PDF', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, false)
    const customer = seedCustomer(db)
    const order = createOrder(db, {
      customerId: customer.id,
      title: 'Lieferung Reinigungsmittel',
      description: '',
      orderDate: '2026-03-10',
      plannedServiceDate: '',
      status: 'completed',
      siteStreet: customer.siteStreet,
      siteZip: customer.siteZip,
      siteCity: customer.siteCity,
      siteNotes: '',
      notes: '',
      items: [
        {
          itemType: 'product',
          catalogItemId: null,
          description: 'Allzweckreiniger 5l',
          quantity: 3,
          unit: 'Stk.',
          unitPrice: 18,
          vatRate: 8.1
        }
      ]
    })
    createTimeEntry(db, {
      customerId: customer.id,
      orderId: order.id,
      workDate: '2026-03-11',
      startTime: '',
      endTime: '',
      durationHours: 2,
      hourlyRate: 48,
      vatRate: 8.1,
      description: 'Auslieferung',
      billable: true,
      notes: ''
    })

    expect(importWorkReportItemsFromOrder(db, order.id)[0]?.description).toBe('Allzweckreiniger 5l')
    expect(importWorkReportItemsFromTimeEntries(db, customer.id, order.id)[0]?.unit).toBe('Std.')

    const report = createWorkReport(db, {
      documentKind: 'delivery_note',
      customerId: customer.id,
      orderId: order.id,
      serviceDate: '2026-03-11',
      billingName: customer.companyName,
      billingStreet: customer.billingStreet,
      billingZip: customer.billingZip,
      billingCity: customer.billingCity,
      billingCountry: customer.billingCountry,
      siteStreet: customer.siteStreet,
      siteZip: customer.siteZip,
      siteCity: customer.siteCity,
      siteNotes: '',
      title: 'Lieferschein Reinigungsmittel',
      summary: '',
      notes: 'Bitte prüfen',
      signedByCustomer: 'Sara Meier',
      signedByStaff: 'M. Real',
      status: 'completed',
      items: importWorkReportItemsFromOrder(db, order.id)
    })
    const pdf = await generateWorkReportPdf(report, getSettings(db))
    expect(pdf.length).toBeGreaterThan(500)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
    db.close()
  })
})
