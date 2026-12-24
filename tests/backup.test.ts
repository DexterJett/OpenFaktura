import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createBackupPayload, exportBackupToFile, restoreBackupFromFile } from '../src/main/backup'
import { createCatalogItem, listCatalogItems } from '../src/main/db/catalogRepo'
import { createCustomer, listCustomers } from '../src/main/db/customersRepo'
import { createDunningNotice, listDunningNotices } from '../src/main/db/dunningRepo'
import { createExpense, listExpenses } from '../src/main/db/expensesRepo'
import { createTimeEntry, listTimeEntries } from '../src/main/db/timeEntriesRepo'
import { createWorkReport, listWorkReports } from '../src/main/db/workReportsRepo'
import { createInvoice, listInvoices, markInvoiceOpen } from '../src/main/db/invoicesRepo'
import { createOrder, listOrders } from '../src/main/db/ordersRepo'
import { createQuote, listQuotes } from '../src/main/db/quotesRepo'
import { createRecurringTemplate, listRecurringTemplates } from '../src/main/db/recurringRepo'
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
    const invoice = createInvoice(db, {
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
      dueDate: '2020-01-01',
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
    markInvoiceOpen(db, invoice.id)
    createQuote(db, {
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
      issueDate: '2026-03-01',
      validUntil: '2099-12-31',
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
    createRecurringTemplate(db, {
      title: 'Wöchentliche Büroreinigung',
      customerId: customer.id,
      siteStreet: customer.siteStreet,
      siteZip: customer.siteZip,
      siteCity: customer.siteCity,
      siteNotes: '',
      interval: 'weekly',
      startDate: '2026-03-01',
      nextRunDate: '2026-03-08',
      endDate: '',
      active: true,
      autoMarkOpen: true,
      currency: 'CHF',
      notes: '',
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
    createDunningNotice(db, { invoiceId: invoice.id, notes: 'Bitte zahlen' })
    createTimeEntry(db, {
      customerId: customer.id,
      orderId: order.id,
      workDate: '2026-03-11',
      startTime: '08:00',
      endTime: '10:00',
      durationHours: 2,
      hourlyRate: 48,
      vatRate: 8.1,
      description: 'Unterhaltsreinigung',
      billable: true,
      notes: ''
    })
    createWorkReport(db, {
      documentKind: 'work_report',
      customerId: customer.id,
      orderId: order.id,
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
      title: 'Reinigungsrapport März',
      summary: 'Unterhalt',
      notes: '',
      signedByCustomer: '',
      signedByStaff: '',
      status: 'draft',
      items: [{ description: 'Bodenreinigung', quantity: 2, unit: 'Std.' }]
    })
    createExpense(db, {
      expenseDate: '2026-03-09',
      supplier: 'Putzmarkt AG',
      category: 'Reinigungsmittel',
      description: 'Allzweckreiniger',
      netAmount: 40,
      vatRate: 8.1,
      currency: 'CHF',
      paymentMethod: 'Bank',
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
    expect(payload.tables.orders).toHaveLength(1)
    expect(payload.tables.order_items).toHaveLength(1)
    expect(payload.tables.invoices).toHaveLength(1)
    expect(payload.tables.invoice_items).toHaveLength(1)
    expect(payload.tables.quotes).toHaveLength(1)
    expect(payload.tables.quote_items).toHaveLength(1)
    expect(payload.tables.recurring_templates).toHaveLength(1)
    expect(payload.tables.recurring_template_items).toHaveLength(1)
    expect(payload.tables.dunning_notices).toHaveLength(1)
    expect(payload.tables.time_entries).toHaveLength(1)
    expect(payload.tables.work_reports).toHaveLength(1)
    expect(payload.tables.work_report_items).toHaveLength(1)
    expect(payload.tables.expenses).toHaveLength(1)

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
    expect(listQuotes(db)[0]?.billingName).toBe('Kunde Backup')
    expect(listRecurringTemplates(db)[0]?.title).toBe('Wöchentliche Büroreinigung')
    expect(listDunningNotices(db)[0]?.notes).toBe('Bitte zahlen')
    expect(listTimeEntries(db)[0]?.description).toBe('Unterhaltsreinigung')
    expect(listWorkReports(db)[0]?.title).toBe('Reinigungsrapport März')
    expect(listExpenses(db)[0]?.supplier).toBe('Putzmarkt AG')
    db.close()
  })
})
