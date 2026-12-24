import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createBackupPayload, exportBackupToFile, restoreBackupFromFile } from '../src/main/backup'
import { createCatalogItem, listCatalogItems } from '../src/main/db/catalogRepo'
import { createCustomer, listCustomers } from '../src/main/db/customersRepo'
import { createInvoice, listInvoices } from '../src/main/db/invoicesRepo'
import { createOrder, listOrders } from '../src/main/db/ordersRepo'
import { getSettings, saveSettings } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'
import { sampleCustomer } from './fixtures'

describe('backup export and restore', () => {
  it('exports all tables and restores them later', async () => {
    const db = await createTestDb()
    const settings = getSettings(db)
    saveSettings(db, {
      ...settings,
      company: { ...settings.company, companyName: 'Backup Test AG' }
    })
    const customer = createCustomer(db, {
      ...sampleCustomer,
      companyName: 'Kunde Backup'
    })
    const order = createOrder(db, {
      customerId: customer.id,
      title: 'Backup Auftrag',
      description: '',
      orderDate: '2026-03-10',
      plannedServiceDate: '',
      status: 'completed',
      siteStreet: customer.siteStreet,
      siteZip: customer.siteZip,
      siteCity: customer.siteCity,
      siteNotes: '',
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Fensterreinigung',
          quantity: 1,
          unit: 'Pauschale',
          unitPrice: 180,
          vatRate: 8.1
        }
      ]
    })
    createInvoice(db, {
      documentType: 'invoice',
      orderId: order.id,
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
      siteNotes: '',
      issueDate: '2026-03-12',
      dueDate: '2026-04-11',
      paidDate: '',
      status: 'draft',
      currency: 'CHF',
      notes: '',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Fensterreinigung',
          quantity: 1,
          unit: 'Pauschale',
          unitPrice: 180,
          vatRate: 8.1
        }
      ]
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
    expect(payload.tables.orders).toHaveLength(1)
    expect(payload.tables.order_items).toHaveLength(1)
    expect(payload.tables.invoices).toHaveLength(1)
    expect(payload.tables.invoice_items).toHaveLength(1)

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
    expect(listOrders(db)[0]?.title).toBe('Backup Auftrag')
    expect(listInvoices(db)[0]?.billingName).toBe('Kunde Backup')
    db.close()
  })
})
