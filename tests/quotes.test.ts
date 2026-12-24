import { describe, expect, it } from 'vitest'
import { convertQuoteToInvoice, convertQuoteToOrder } from '../src/main/documents'
import { getInvoice } from '../src/main/db/invoicesRepo'
import { getOrder } from '../src/main/db/ordersRepo'
import {
  createQuote,
  deleteQuote,
  getQuote,
  listQuotes,
  refreshExpiredQuotes,
  updateQuote
} from '../src/main/db/quotesRepo'
import { getSettings } from '../src/main/db/settingsRepo'
import { generateQuotePdf } from '../src/main/pdf/quotePdf'
import { createTestDb } from './helpers'
import { seedCompanyForPdf, seedCustomer } from './fixtures'

function quoteInput(customerId: number, extras: Record<string, unknown> = {}) {
  return {
    customerId,
    billingName: 'Alpenreinigung Anstalt',
    billingStreet: 'Landstrasse 1',
    billingZip: '9490',
    billingCity: 'Vaduz',
    billingCountry: 'LI',
    siteStreet: 'Im alten Riet 12',
    siteZip: '9494',
    siteCity: 'Schaan',
    siteNotes: 'Schlüssel beim Hauswart',
    issueDate: '2026-03-01',
    validUntil: '2099-12-31',
    status: 'draft' as const,
    currency: 'CHF' as const,
    notes: 'Offerte Unterhaltsreinigung',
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
    ],
    ...extras
  }
}

describe('quotes CRUD, conversion and PDF', () => {
  it('creates, searches, updates and deletes quotes', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createQuote(db, quoteInput(customer.id))

    expect(created.quoteNumber).toMatch(/^AN-/)
    expect(created.siteCity).toBe('Schaan')
    expect(created.grandTotal).toBe(103.8)
    expect(getSettings(db).numberRanges.quotes.nextNumber).toBe(2)
    expect(listQuotes(db, { query: 'Schaan' })).toHaveLength(1)
    expect(listQuotes(db, { status: 'draft' })).toHaveLength(1)

    const updated = updateQuote(db, created.id, quoteInput(customer.id, { status: 'sent', notes: 'Bitte prüfen' }))
    expect(updated.status).toBe('sent')
    expect(updated.notes).toContain('prüfen')

    deleteQuote(db, created.id)
    expect(listQuotes(db)).toHaveLength(0)
    db.close()
  })

  it('marks sent quotes as expired after valid_until', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createQuote(db, quoteInput(customer.id, { status: 'sent', validUntil: '2020-01-01' }))
    expect(refreshExpiredQuotes(db, '2026-03-10')).toBe(1)
    expect(getQuote(db, created.id)?.status).toBe('expired')
    expect(listQuotes(db, { status: 'expired' })).toHaveLength(1)
    db.close()
  })

  it('converts a quote into an order and marks it accepted', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const quote = createQuote(db, quoteInput(customer.id, { status: 'sent' }))
    const order = convertQuoteToOrder(db, quote.id)

    expect(order.siteCity).toBe('Schaan')
    expect(order.items[0]?.description).toBe('Unterhaltsreinigung')
    expect(getQuote(db, quote.id)?.status).toBe('accepted')
    expect(getQuote(db, quote.id)?.convertedOrderId).toBe(order.id)
    expect(getOrder(db, order.id)?.customerId).toBe(customer.id)
    db.close()
  })

  it('converts a quote into a draft invoice and marks it accepted', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const quote = createQuote(db, quoteInput(customer.id, { status: 'sent' }))
    const invoice = convertQuoteToInvoice(db, quote.id)

    expect(invoice.status).toBe('draft')
    expect(invoice.billingName).toBe('Alpenreinigung Anstalt')
    expect(invoice.siteCity).toBe('Schaan')
    expect(invoice.items[0]?.quantity).toBe(2)
    expect(getQuote(db, quote.id)?.status).toBe('accepted')
    expect(getQuote(db, quote.id)?.convertedInvoiceId).toBe(invoice.id)
    expect(getInvoice(db, invoice.id)?.invoiceNumber).toMatch(/^RE-/)
    db.close()
  })

  it('creates a non-empty quote PDF', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, false)
    const customer = seedCustomer(db)
    const quote = createQuote(db, quoteInput(customer.id))
    const pdf = await generateQuotePdf(quote, getSettings(db))
    expect(pdf.length).toBeGreaterThan(500)
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
    db.close()
  })
})
