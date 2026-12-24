import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createBackupPayload, exportBackupToFile, restoreBackupFromFile } from '../src/main/backup'
import { createCatalogItem, listCatalogItems } from '../src/main/db/catalogRepo'
import { createCustomer, listCustomers } from '../src/main/db/customersRepo'
import { getSettings, saveSettings } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'

describe('backup export and restore', () => {
  it('exports all tables and restores them later', async () => {
    const db = await createTestDb()
    const settings = getSettings(db)
    saveSettings(db, {
      ...settings,
      company: { ...settings.company, companyName: 'Backup Test AG' }
    })
    createCustomer(db, {
      customerNumber: '',
      companyName: 'Kunde Backup',
      contactPerson: '',
      email: '',
      phone: '',
      billingStreet: '',
      billingZip: '',
      billingCity: 'Vaduz',
      billingCountry: 'LI',
      siteStreet: '',
      siteZip: '',
      siteCity: '',
      siteNotes: '',
      notes: ''
    })
    createCatalogItem(db, {
      itemType: 'service',
      sku: 'S1',
      name: 'Fensterreinigung',
      description: '',
      unit: 'Pauschale',
      defaultUnitPrice: 180,
      defaultVatRate: 8.1
    })

    const payload = createBackupPayload(db, '0.1.0')
    expect(payload.format).toBe('openfaktura-backup')
    expect(payload.tables.customers).toHaveLength(1)
    expect(payload.tables.catalog_items).toHaveLength(1)

    const dir = mkdtempSync(join(tmpdir(), 'openfaktura-'))
    const filePath = join(dir, 'backup.json')
    exportBackupToFile(db, filePath, '0.1.0')
    const written = JSON.parse(readFileSync(filePath, 'utf8')) as { tables: { customers: unknown[] } }
    expect(written.tables.customers).toHaveLength(1)

    saveSettings(db, {
      ...getSettings(db),
      company: { ...getSettings(db).company, companyName: 'Geändert' }
    })
    restoreBackupFromFile(db, filePath)

    expect(getSettings(db).company.companyName).toBe('Backup Test AG')
    expect(listCustomers(db)[0]?.companyName).toBe('Kunde Backup')
    expect(listCatalogItems(db)[0]?.name).toBe('Fensterreinigung')
    db.close()
  })
})
