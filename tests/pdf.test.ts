import { describe, expect, it } from 'vitest'
import { createInvoice } from '../src/main/db/invoicesRepo'
import { createQuote } from '../src/main/db/quotesRepo'
import { getSettings } from '../src/main/db/settingsRepo'
import { createWorkReport } from '../src/main/db/workReportsRepo'
import { generateInvoicePdf } from '../src/main/pdf/invoicePdf'
import { generateQuotePdf } from '../src/main/pdf/quotePdf'
import { generateWorkReportPdf } from '../src/main/pdf/workReportPdf'
import { hoursMinutesToDecimalHours } from '../src/shared/domain/quantity'
import { createTestDb } from './helpers'
import { seedCompanyForPdf, seedCustomer } from './fixtures'
import { extractPdfText } from './pdfText'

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

  it('prints hour quantities as H:MM and other units as decimals', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, false)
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
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Unterhalt 90 Minuten',
          quantity: hoursMinutesToDecimalHours(1, 30),
          unit: 'Std.',
          unitPrice: 32.2,
          vatRate: 8.1
        },
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Kurzreinigung',
          quantity: hoursMinutesToDecimalHours(0, 20),
          unit: 'Std.',
          unitPrice: 30,
          vatRate: 8.1
        },
        {
          itemType: 'product',
          catalogItemId: null,
          description: 'Reinigungsmittel',
          quantity: 2.5,
          unit: 'Stk.',
          unitPrice: 12,
          vatRate: 8.1
        }
      ]
    })

    expect(invoice.subtotal).toBe(88.3)
    const pdf = await generateInvoicePdf(invoice, getSettings(db))
    const text = extractPdfText(pdf)
    expect(text).toContain('1:30')
    expect(text).toContain('0:20')
    expect(text).toContain('2.5')
    expect(text).not.toContain('0.333')
    db.close()
  })
})

describe('quote and work report PDF quantities', () => {
  it('prints hour and decimal quantities on quotes', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, false)
    const customer = seedCustomer(db)
    const quote = createQuote(db, {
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
      validUntil: '2026-03-31',
      status: 'draft',
      currency: 'CHF',
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Grundreinigung',
          quantity: hoursMinutesToDecimalHours(2, 45),
          unit: 'Std.',
          unitPrice: 48,
          vatRate: 8.1
        },
        {
          itemType: 'product',
          catalogItemId: null,
          description: 'Pads',
          quantity: 12.75,
          unit: 'Stk.',
          unitPrice: 2,
          vatRate: 8.1
        }
      ]
    })
    const pdf = await generateQuotePdf(quote, getSettings(db))
    const text = extractPdfText(pdf)
    expect(text).toContain('2:45')
    expect(text).toContain('12.75')
    db.close()
  })

  it('prints hour and decimal quantities on work reports', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, false)
    const customer = seedCustomer(db)
    const report = createWorkReport(db, {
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
      siteNotes: '',
      title: 'Rapport Stunden',
      summary: '',
      notes: '',
      signedByCustomer: '',
      signedByStaff: '',
      status: 'draft',
      items: [
        { description: 'Bodenreinigung', quantity: hoursMinutesToDecimalHours(10, 0), unit: 'Std.' },
        { description: 'Material', quantity: 3, unit: 'Pauschale' }
      ]
    })
    const pdf = await generateWorkReportPdf(report, getSettings(db))
    const text = extractPdfText(pdf)
    expect(text).toContain('10:00')
    expect(text).toContain('3')
    db.close()
  })
})
