import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/shared/defaults'
import { listAppliedMigrations } from '../src/main/db/migrations'
import { getSettings } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'

describe('database migrations', () => {
  it('applies the initial schema and default settings', async () => {
    const db = await createTestDb()
    const tables = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .map((row) => row.name)

    expect(tables).toEqual(
      expect.arrayContaining([
        'schema_migrations',
        'settings',
        'customers',
        'catalog_items',
        'orders',
        'order_items',
        'invoices',
        'invoice_items',
        'quotes',
        'quote_items',
        'recurring_templates',
        'recurring_template_items',
        'dunning_notices',
        'time_entries',
        'work_reports',
        'work_report_items',
        'expenses'
      ])
    )
    expect(db.schemaVersion()).toBe(6)
    expect(listAppliedMigrations(db)).toEqual([
      { version: 1, name: 'initial_schema' },
      { version: 2, name: 'orders_and_invoices' },
      { version: 3, name: 'quotes_recurring_dunning' },
      { version: 4, name: 'time_tracking_work_reports_expenses' },
      { version: 5, name: 'document_languages' },
      { version: 6, name: 'invoice_external_id' }
    ])

    const settings = getSettings(db)
    expect(settings.bank.defaultCurrency).toBe(DEFAULT_SETTINGS.bank.defaultCurrency)
    expect(settings.vat.rates.map((rate) => rate.rate)).toEqual([8.1, 2.6, 3.8, 0])
    expect(settings.features.qr_bill).toBe(true)
    expect(settings.dunning.level1.feeAmount).toBe(0)
    expect(settings.dunning.level2.feeAmount).toBe(20)
    expect(settings.dunning.level3.graceDays).toBe(10)
    db.close()
  })

  it('is idempotent when migrations run again', async () => {
    const db = await createTestDb()
    const { applyMigrations } = await import('../src/main/db/migrations')
    applyMigrations(db)
    expect(listAppliedMigrations(db)).toHaveLength(6)
    db.close()
  })

  it('keeps existing customers and documents usable after the language migration', async () => {
    const db = await createTestDb()
    const { applyMigrations } = await import('../src/main/db/migrations')
    const { createCustomer, getCustomer } = await import('../src/main/db/customersRepo')
    const { createInvoice, getInvoice } = await import('../src/main/db/invoicesRepo')
    const { sampleCustomer } = await import('./fixtures')

    const customer = createCustomer(db, sampleCustomer)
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
      siteStreet: '',
      siteZip: '',
      siteCity: '',
      siteNotes: '',
      issueDate: '2026-03-01',
      dueDate: '2026-03-31',
      paidDate: '',
      status: 'draft',
      currency: 'CHF',
      notes: 'Bestehende Notiz',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Unterhalt',
          quantity: 1,
          unit: 'Std.',
          unitPrice: 40,
          vatRate: 8.1
        }
      ]
    })

    db.exec(`
      ALTER TABLE customers DROP COLUMN document_language;
      ALTER TABLE invoices DROP COLUMN document_language;
      ALTER TABLE quotes DROP COLUMN document_language;
      ALTER TABLE work_reports DROP COLUMN document_language;
      DELETE FROM schema_migrations WHERE version = 5;
    `)
    applyMigrations(db)

    expect(db.schemaVersion()).toBe(6)
    expect(getCustomer(db, customer.id)?.companyName).toBe(sampleCustomer.companyName)
    expect(getCustomer(db, customer.id)?.documentLanguage).toBe('')
    expect(getInvoice(db, invoice.id)?.notes).toBe('Bestehende Notiz')
    expect(getInvoice(db, invoice.id)?.documentLanguage).toBe('de')
    db.close()
  })
})
