import { describe, expect, it } from 'vitest'
import { createDunningNotice, listDunningCandidates, listDunningNotices } from '../src/main/db/dunningRepo'
import { createInvoice, markInvoiceOpen } from '../src/main/db/invoicesRepo'
import { getSettings } from '../src/main/db/settingsRepo'
import { generateDunningPdf } from '../src/main/pdf/dunningPdf'
import { createTestDb } from './helpers'
import { seedCompanyForPdf, seedCustomer } from './fixtures'

function invoiceInput(customerId: number) {
  return {
    documentType: 'invoice' as const,
    orderId: null,
    relatedInvoiceId: null,
    customerId,
    billingName: 'Alpenreinigung Anstalt',
    billingStreet: 'Landstrasse 1',
    billingZip: '9490',
    billingCity: 'Vaduz',
    billingCountry: 'LI',
    siteStreet: 'Im alten Riet 12',
    siteZip: '9494',
    siteCity: 'Schaan',
    siteNotes: '',
    issueDate: '2026-01-01',
    dueDate: '2026-01-31',
    paidDate: '',
    status: 'draft' as const,
    currency: 'CHF' as const,
    notes: '',
    items: [
      {
        itemType: 'service' as const,
        catalogItemId: null,
        description: 'Unterhaltsreinigung',
        quantity: 2,
        unit: 'Std.',
        unitPrice: 48,
        vatRate: 8.1
      }
    ]
  }
}

describe('dunning notices, level progression and PDF', () => {
  it('lists overdue invoices and issues the next dunning level', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const invoice = createInvoice(db, invoiceInput(customer.id))
    markInvoiceOpen(db, invoice.id)

    const candidates = listDunningCandidates(db, '2026-03-10')
    expect(candidates).toHaveLength(1)
    expect(candidates[0]?.daysOverdue).toBeGreaterThan(0)
    expect(candidates[0]?.currentLevel).toBe(0)
    expect(candidates[0]?.nextLevel).toBe(1)

    const first = createDunningNotice(db, {
      invoiceId: invoice.id,
      feeAmount: 0,
      dueDate: '2026-03-20',
      noticeDate: '2026-03-10'
    })
    expect(first.level).toBe(1)
    expect(first.totalDue).toBe(invoice.grandTotal)

    const second = createDunningNotice(db, {
      invoiceId: invoice.id,
      feeAmount: 20,
      dueDate: '2026-03-30',
      noticeDate: '2026-03-21'
    })
    expect(second.level).toBe(2)
    expect(second.totalDue).toBe(123.8)

    const third = createDunningNotice(db, { invoiceId: invoice.id, noticeDate: '2026-04-01' })
    expect(third.level).toBe(3)
    expect(listDunningNotices(db, invoice.id)).toHaveLength(3)
    expect(() => createDunningNotice(db, { invoiceId: invoice.id })).toThrow(/höchste Mahnstufe/)
    db.close()
  })

  it('creates dunning PDFs with and without QR-bill', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, false)
    const customer = seedCustomer(db)
    const invoice = createInvoice(db, invoiceInput(customer.id))
    markInvoiceOpen(db, invoice.id)
    const notice = createDunningNotice(db, { invoiceId: invoice.id, noticeDate: '2026-03-10', dueDate: '2026-03-20' })

    const withoutQr = await generateDunningPdf(notice, invoice, getSettings(db))
    expect(withoutQr.subarray(0, 4).toString()).toBe('%PDF')
    expect(withoutQr.length).toBeGreaterThan(400)

    seedCompanyForPdf(db, true)
    const withQr = await generateDunningPdf(notice, invoice, getSettings(db))
    expect(withQr.subarray(0, 4).toString()).toBe('%PDF')
    expect(withQr.length).toBeGreaterThan(withoutQr.length)
    db.close()
  })
})
