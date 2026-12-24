import { describe, expect, it } from 'vitest'
import { todayIsoDate } from '../src/shared/domain/dates'
import { isInvoiceOverdue } from '../src/shared/domain/overdue'
import { getDashboardStats } from '../src/main/dashboard'
import { createCreditNoteFromInvoice } from '../src/main/documents'
import {
  createInvoice,
  getInvoice,
  listInvoices,
  markInvoiceOpen,
  markInvoicePaid,
  refreshOverdueInvoices,
  updateInvoice
} from '../src/main/db/invoicesRepo'
import { getSettings } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'
import { seedCustomer } from './fixtures'

function invoiceInput(customerId: number, extras: Record<string, unknown> = {}) {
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
    issueDate: '2026-03-01',
    dueDate: '2026-03-31',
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
    ],
    ...extras
  }
}

describe('invoices CRUD, overdue and credit notes', () => {
  it('creates invoices with totals, due dates and payment references', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createInvoice(db, invoiceInput(customer.id, { dueDate: '' }))

    expect(created.invoiceNumber).toMatch(/^RE-/)
    expect(created.dueDate).toBe('2026-03-31')
    expect(created.subtotal).toBe(96)
    expect(created.vatTotal).toBe(7.78)
    expect(created.grandTotal).toBe(103.8)
    expect(created.qrReference.startsWith('RF')).toBe(true)
    expect(created.vatMode).toBe(getSettings(db).vat.vatMode)
    db.close()
  })

  it('updates drafts and marks invoices open and paid', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createInvoice(db, invoiceInput(customer.id, { dueDate: '2099-12-31' }))
    const updated = updateInvoice(
      db,
      created.id,
      invoiceInput(customer.id, { dueDate: '2099-12-31', notes: 'Bitte barrierefrei anliefern' })
    )
    expect(updated.notes).toContain('barrierefrei')

    const opened = markInvoiceOpen(db, created.id)
    expect(opened.status).toBe('open')
    const paid = markInvoicePaid(db, created.id, '2026-03-20')
    expect(paid.status).toBe('paid')
    expect(paid.paidDate).toBe('2026-03-20')
    db.close()
  })

  it('detects overdue open invoices', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createInvoice(db, invoiceInput(customer.id, { dueDate: '2020-01-01' }))
    markInvoiceOpen(db, created.id)

    expect(isInvoiceOverdue({ status: 'open', dueDate: '2020-01-01' }, todayIsoDate())).toBe(true)
    expect(refreshOverdueInvoices(db)).toBe(1)
    expect(getInvoice(db, created.id)?.status).toBe('overdue')
    expect(listInvoices(db, { status: 'overdue' })).toHaveLength(1)

    const stats = getDashboardStats(db)
    expect(stats.openInvoiceCount).toBe(1)
    expect(stats.overdueInvoiceCount).toBe(1)
    db.close()
  })

  it('creates a credit note with its own number range', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const invoice = createInvoice(db, invoiceInput(customer.id))
    markInvoiceOpen(db, invoice.id)
    const creditNote = createCreditNoteFromInvoice(db, invoice.id)

    expect(creditNote.documentType).toBe('credit_note')
    expect(creditNote.invoiceNumber).toMatch(/^GS-/)
    expect(creditNote.relatedInvoiceId).toBe(invoice.id)
    expect(getInvoice(db, invoice.id)?.status).toBe('canceled')
    db.close()
  })
})
