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
    expect(db.schemaVersion()).toBe(4)
    expect(listAppliedMigrations(db)).toEqual([
      { version: 1, name: 'initial_schema' },
      { version: 2, name: 'orders_and_invoices' },
      { version: 3, name: 'quotes_recurring_dunning' },
      { version: 4, name: 'time_tracking_work_reports_expenses' }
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
    expect(listAppliedMigrations(db)).toHaveLength(4)
    db.close()
  })
})
