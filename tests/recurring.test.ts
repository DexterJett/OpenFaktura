import { describe, expect, it } from 'vitest'
import { todayIsoDate } from '../src/shared/domain/dates'
import { advanceRecurringDate } from '../src/shared/domain/recurring'
import {
  generateDueRecurringInvoices,
  generateInvoiceFromRecurringTemplate
} from '../src/main/documents'
import { getInvoice } from '../src/main/db/invoicesRepo'
import {
  countDueRecurringTemplates,
  createRecurringTemplate,
  deleteRecurringTemplate,
  getRecurringTemplate,
  listRecurringTemplates,
  setRecurringTemplateActive,
  updateRecurringTemplate
} from '../src/main/db/recurringRepo'
import { createTestDb } from './helpers'
import { seedCustomer } from './fixtures'

function templateInput(customerId: number, extras: Record<string, unknown> = {}) {
  return {
    title: 'Wöchentliche Büroreinigung',
    customerId,
    siteStreet: 'Im alten Riet 12',
    siteZip: '9494',
    siteCity: 'Schaan',
    siteNotes: '',
    interval: 'weekly' as const,
    startDate: '2026-03-01',
    nextRunDate: '2026-03-01',
    endDate: '',
    active: true,
    autoMarkOpen: true,
    currency: 'CHF' as const,
    notes: 'Laufender Vertrag',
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

describe('recurring templates and due execution', () => {
  it('creates, updates, pauses and deletes templates', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const created = createRecurringTemplate(db, templateInput(customer.id))
    expect(created.title).toContain('Büroreinigung')
    expect(created.active).toBe(true)
    expect(listRecurringTemplates(db, { query: 'Schaan' })).toHaveLength(1)

    const updated = updateRecurringTemplate(db, created.id, templateInput(customer.id, { title: 'Monatsreinigung' }))
    expect(updated.title).toBe('Monatsreinigung')

    const paused = setRecurringTemplateActive(db, created.id, false)
    expect(paused.active).toBe(false)

    deleteRecurringTemplate(db, created.id)
    expect(listRecurringTemplates(db)).toHaveLength(0)
    db.close()
  })

  it('advances next run dates across all intervals', () => {
    expect(advanceRecurringDate('2026-03-01', 'weekly')).toBe('2026-03-08')
    expect(advanceRecurringDate('2026-03-01', 'biweekly')).toBe('2026-03-15')
    expect(advanceRecurringDate('2026-01-31', 'monthly')).toBe('2026-02-28')
    expect(advanceRecurringDate('2026-01-15', 'quarterly')).toBe('2026-04-15')
    expect(advanceRecurringDate('2024-02-29', 'yearly')).toBe('2025-02-28')
  })

  it('generates an invoice, advances the next run date and pauses at the end date', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    const template = createRecurringTemplate(
      db,
      templateInput(customer.id, { interval: 'monthly', nextRunDate: '2026-03-01', endDate: '2026-03-15' })
    )

    const invoice = generateInvoiceFromRecurringTemplate(db, template.id, todayIsoDate())
    expect(invoice.status).toBe('open')
    expect(invoice.siteCity).toBe('Schaan')
    expect(getInvoice(db, invoice.id)?.items[0]?.description).toBe('Unterhaltsreinigung')

    const advanced = getRecurringTemplate(db, template.id)
    expect(advanced?.nextRunDate).toBe('2026-04-01')
    expect(advanced?.active).toBe(false)
    db.close()
  })

  it('generates invoices for all due templates in one run', async () => {
    const db = await createTestDb()
    const customer = seedCustomer(db)
    createRecurringTemplate(db, templateInput(customer.id, { nextRunDate: '2026-03-01' }))
    createRecurringTemplate(
      db,
      templateInput(customer.id, { title: 'Fenster', nextRunDate: '2026-03-20', interval: 'monthly' })
    )
    createRecurringTemplate(db, templateInput(customer.id, { title: 'Pausiert', active: false, nextRunDate: '2026-03-01' }))

    expect(countDueRecurringTemplates(db, '2026-03-10')).toBe(1)
    const result = generateDueRecurringInvoices(db, '2026-03-10')
    expect(result.generatedCount).toBe(1)
    expect(result.invoices[0]?.invoiceNumber).toMatch(/^RE-/)
    const billed = listRecurringTemplates(db).find((template) => template.title === 'Wöchentliche Büroreinigung')
    expect(billed?.nextRunDate).toBe('2026-03-08')
    db.close()
  })
})
