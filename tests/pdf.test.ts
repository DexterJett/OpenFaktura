import { describe, expect, it } from 'vitest'
import { createInvoice } from '../src/main/db/invoicesRepo'
import { getSettings } from '../src/main/db/settingsRepo'
import { generateInvoicePdf } from '../src/main/pdf/invoicePdf'
import { createTestDb } from './helpers'
import { seedCompanyForPdf, seedCustomer } from './fixtures'

async function createSampleInvoice(qrBill: boolean) {
  const db = await createTestDb()
  seedCompanyForPdf(db, qrBill)
  const customer = seedCustomer(db)
  const invoice = createInvoice(db, {
    documentType: 'invoice',
    orderId: null,
    relatedInvoiceId: null,
    customerId: customer.id,
    billingName: customer.companyName,
    billingStreet: customer.billingStreet,
    billingZip: customer.billingZip,
    billingCity: customer.billingCity,
    billingCountry: customer.billingCountry,
    siteStreet: customer.siteStreet,
    siteZip: customer.siteZip,
    siteCity: customer.siteCity,
    siteNotes: customer.siteNotes,
    issueDate: '2026-03-01',
    dueDate: '2026-03-31',
    paidDate: '',
    status: 'draft',
    currency: 'CHF',
    notes: 'Vielen Dank.',
    items: [
      {
        itemType: 'service',
        catalogItemId: null,
        description: 'Unterhaltsreinigung',
        quantity: 2,
        unit: 'Std.',
        unitPrice: 48,
        vatRate: 8.1
      }
    ]
  })
  return { db, invoice, settings: getSettings(db) }
}

describe('invoice PDF export', () => {
  it('creates a non-empty PDF without QR-bill when the module is disabled', async () => {
    const { db, invoice, settings } = await createSampleInvoice(false)
    const pdf = await generateInvoicePdf(invoice, settings)
    expect(pdf.length).toBeGreaterThan(500)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
    db.close()
  })

  it('creates a non-empty PDF with Swiss QR-bill when the module is enabled', async () => {
    const { db, invoice, settings } = await createSampleInvoice(true)
    const pdf = await generateInvoicePdf(invoice, settings)
    expect(pdf.length).toBeGreaterThan(800)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
    db.close()
  })
})
