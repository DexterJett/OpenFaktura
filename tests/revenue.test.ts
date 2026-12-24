import { describe, expect, it } from 'vitest'
import { resolveRevenuePeriod } from '../src/shared/domain/revenue'
import { createExpense } from '../src/main/db/expensesRepo'
import { createInvoice, markInvoiceOpen, markInvoicePaid } from '../src/main/db/invoicesRepo'
import { exportRevenueCsv, getRevenueOverview } from '../src/main/revenue'
import { createTestDb } from './helpers'
import { seedCustomer } from './fixtures'

describe('revenue overview', () => {
  it('resolves period presets', () => {
    expect(resolveRevenuePeriod({ preset: 'current_month', today: '2026-03-15' })).toEqual({
      preset: 'current_month',
      fromDate: '2026-03-01',
      toDate: '2026-03-31'
    })
    expect(resolveRevenuePeriod({ preset: 'current_quarter', today: '2026-05-02' })).toEqual({
      preset: 'current_quarter',
      fromDate: '2026-04-01',
      toDate: '2026-06-30'
    })
    expect(resolveRevenuePeriod({ preset: 'last_year', today: '2026-03-15' })).toEqual({
      preset: 'last_year',
      fromDate: '2025-01-01',
      toDate: '2025-12-31'
    })
    expect(
      resolveRevenuePeriod({
        preset: 'custom',
        fromDate: '2026-02-01',
        toDate: '2026-02-28',
        today: '2026-03-15'
      })
    ).toEqual({
      preset: 'custom',
      fromDate: '2026-02-01',
      toDate: '2026-02-28'
    })
  })

  it('calculates KPIs, monthly rows, VAT and CSV for a period', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const paid = createInvoice(db, {
      documentType: 'invoice',
      orderId: null,
      relatedInvoiceId: null,
      customerId: customer.id,
      billingName: customer.companyName,
      billingStreet: customer.billingStreet,
      billingZip: customer.billingZip,
      billingCity: customer.billingCity,
      billingCountry: customer.billingCountry,
      siteStreet: '',
      siteZip: '',
      siteCity: '',
      siteNotes: '',
      issueDate: '2026-03-02',
      dueDate: '2026-03-31',
      paidDate: '',
      status: 'draft',
      currency: 'CHF',
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Unterhalt',
          quantity: 2,
          unit: 'Std.',
          unitPrice: 50,
          vatRate: 8.1
        }
      ]
    })
    markInvoiceOpen(db, paid.id)
    markInvoicePaid(db, paid.id, '2026-03-10')

    const open = createInvoice(db, {
      documentType: 'invoice',
      orderId: null,
      relatedInvoiceId: null,
      customerId: customer.id,
      billingName: customer.companyName,
      billingStreet: customer.billingStreet,
      billingZip: customer.billingZip,
      billingCity: customer.billingCity,
      billingCountry: customer.billingCountry,
      siteStreet: '',
      siteZip: '',
      siteCity: '',
      siteNotes: '',
      issueDate: '2026-03-12',
      dueDate: '2026-04-12',
      paidDate: '',
      status: 'draft',
      currency: 'CHF',
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Fenster',
          quantity: 1,
          unit: 'Pauschale',
          unitPrice: 80,
          vatRate: 8.1
        }
      ]
    })
    markInvoiceOpen(db, open.id)

    createExpense(db, {
      expenseDate: '2026-03-09',
      supplier: 'Putzmarkt AG',
      category: 'Reinigungsmittel',
      description: 'Reiniger',
      netAmount: 40,
      vatRate: 8.1,
      currency: 'CHF',
      paymentMethod: 'Bank',
      notes: ''
    })

    const overview = getRevenueOverview(db, { preset: 'current_month', today: '2026-03-20' })
    expect(overview.paidRevenue).toBe(paid.grandTotal)
    expect(overview.openReceivables).toBe(open.grandTotal)
    expect(overview.expenses).toBe(43.24)
    expect(overview.netBalance).toBeCloseTo(paid.grandTotal - 43.24, 2)
    expect(overview.collectedVat).toBe(paid.vatTotal)
    expect(overview.inputVat).toBe(3.24)
    expect(overview.months).toHaveLength(1)
    expect(overview.vatLiable).toBe(true)

    const csv = exportRevenueCsv(db, { preset: 'current_month', today: '2026-03-20' })
    expect(csv).toContain('Bezahlte Einnahmen')
    expect(csv).toContain('März 2026')
    db.close()
  })
})
