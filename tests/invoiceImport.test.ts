import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createCatalogItem } from '../src/main/db/catalogRepo'
import { createCustomer } from '../src/main/db/customersRepo'
import { findInvoiceByExternalId, listInvoices } from '../src/main/db/invoicesRepo'
import { importInvoiceFileContents } from '../src/main/invoiceImport'
import {
  processImportFile,
  processPendingImportFiles,
  startInvoiceImportController
} from '../src/main/invoiceImportFolder'
import {
  parseImportQuantity,
  parseInvoiceImportCsv,
  parseInvoiceImportJson
} from '../src/shared/domain/invoiceImport'
import { setCurrentLocale } from '../src/shared/i18n'
import { createTestDb } from './helpers'
import { sampleCustomer } from './fixtures'

function seedImportData(db: Awaited<ReturnType<typeof createTestDb>>) {
  const customer = createCustomer(db, { ...sampleCustomer, customerNumber: 'K-0003' })
  const catalog = createCatalogItem(db, {
    itemType: 'service',
    sku: 'REIN-STD',
    name: 'Unterhaltsreinigung',
    description: 'laufender Unterhalt',
    unit: 'Std.',
    defaultUnitPrice: 48,
    defaultVatRate: 8.1
  })
  return { customer, catalog }
}

describe('invoice import parser', () => {
  it('parses JSON invoices and hour quantities', () => {
    setCurrentLocale('de')
    const document = parseInvoiceImportJson(`{
      "version": 1,
      "invoices": [{
        "externalId": "ext-1",
        "customer": { "number": "K-0003" },
        "date": "2026-12-15",
        "serviceDate": "Dezember 2026",
        "items": [{ "catalogSku": "REIN-STD", "quantity": "36:30" }]
      }]
    }`)
    expect(document.invoices).toHaveLength(1)
    expect(document.invoices[0]?.items[0]?.quantity).toBe(36.5)
    expect(document.invoices[0]?.items[0]?.unit).toBe('Std.')
  })

  it('rejects invalid JSON with a German message', () => {
    setCurrentLocale('de')
    expect(() => parseInvoiceImportJson('{')).toThrow('Die Datei ist kein gültiges JSON.')
  })

  it('parses h:mm only for hour units', () => {
    setCurrentLocale('de')
    expect(parseImportQuantity('36:30', 'Std.', 1, 1)).toBe(36.5)
    expect(() => parseImportQuantity('36:30', 'Stk.', 1, 1)).toThrow(/h:mm/)
  })

  it('parses CSV with semicolon, comma, BOM and grouped rows', () => {
    const semicolon = parseInvoiceImportCsv(
      '\uFEFFRechnung;Kundennummer oder Kunde;Datum;Leistungszeitraum;Artikel-Nr oder Beschreibung;Menge;Einheit;Preis\r\n' +
        'R-1;K-0003;2026-12-15;Dezember 2026;REIN-STD;36:30;Std.;\r\n' +
        'R-1;K-0003;2026-12-15;Dezember 2026;Material;1;Pauschale;25,00\r\n'
    )
    expect(semicolon.invoices).toHaveLength(1)
    expect(semicolon.invoices[0]?.items).toHaveLength(2)
    expect(semicolon.invoices[0]?.items[0]?.quantity).toBe(36.5)

    const comma = parseInvoiceImportCsv(
      'Rechnung,Kunde,Datum,Leistungszeitraum,Beschreibung,Menge,Einheit,Preis\n' +
        'R-2,Alpenreinigung Anstalt,15.12.2026,Dezember 2026,Fensterreinigung,2,Std.,48.5\n'
    )
    expect(comma.invoices[0]?.customer.name).toBe('Alpenreinigung Anstalt')
    expect(comma.invoices[0]?.date).toBe('2026-12-15')
    expect(comma.invoices[0]?.items[0]?.unitPrice).toBe(48.5)
  })
})

describe('invoice import resolution and drafts', () => {
  it('creates a draft from customer number and catalog SKU', async () => {
    const db = await createTestDb()
    const { customer, catalog } = seedImportData(db)
    const result = importInvoiceFileContents(
      db,
      'rechnung.json',
      JSON.stringify({
        version: 1,
        invoices: [
          {
            externalId: 'job-1',
            customer: { number: 'k-0003' },
            date: '2026-12-15',
            dueDays: 14,
            items: [{ catalogSku: 'rein-std', quantity: '36:30', unitPrice: 50 }]
          }
        ]
      })
    )

    expect(result.created).toHaveLength(1)
    const invoice = result.created[0]
    expect(invoice?.status).toBe('draft')
    expect(invoice?.customerId).toBe(customer.id)
    expect(invoice?.dueDate).toBe('2026-12-29')
    expect(invoice?.qrReference.startsWith('RF')).toBe(true)
    expect(invoice?.invoiceNumber).toMatch(/^RE-/)
    expect(invoice?.items[0]?.catalogItemId).toBe(catalog.id)
    expect(invoice?.items[0]?.quantity).toBe(36.5)
    expect(invoice?.items[0]?.unitPrice).toBe(50)
    expect(invoice?.items[0]?.description).toContain('Unterhaltsreinigung')
    db.close()
  })

  it('resolves customers by exact case-insensitive name and rejects missing or ambiguous names', async () => {
    const db = await createTestDb()
    seedImportData(db)
    const created = importInvoiceFileContents(
      db,
      'name.json',
      JSON.stringify({
        version: 1,
        invoices: [
          {
            customer: { name: 'alpenreinigung anstalt' },
            items: [{ description: 'Fenster', quantity: 1, unit: 'Pauschale', unitPrice: 80, vatRate: 8.1 }]
          }
        ]
      })
    )
    expect(created.created[0]?.billingName).toBe('Alpenreinigung Anstalt')

    createCustomer(db, { ...sampleCustomer, customerNumber: 'K-0099', companyName: 'Alpenreinigung Anstalt' })
    expect(() =>
      importInvoiceFileContents(
        db,
        'dup.json',
        JSON.stringify({
          version: 1,
          invoices: [
            {
              customer: { name: 'Alpenreinigung Anstalt' },
              items: [{ description: 'Fenster', quantity: 1, unitPrice: 80 }]
            }
          ]
        })
      )
    ).toThrow(/Mehrere Kunden/)

    expect(() =>
      importInvoiceFileContents(
        db,
        'missing.json',
        JSON.stringify({
          version: 1,
          invoices: [
            {
              customer: { name: 'Unbekannt AG' },
              items: [{ description: 'Fenster', quantity: 1, unitPrice: 80 }]
            }
          ]
        })
      )
    ).toThrow(/keinen Kunden/)
    db.close()
  })

  it('does not create a second invoice for the same externalId', async () => {
    const db = await createTestDb()
    seedImportData(db)
    const payload = JSON.stringify({
      version: 1,
      invoices: [
        {
          externalId: 'same-id',
          customer: { number: 'K-0003' },
          items: [{ catalogSku: 'REIN-STD', quantity: 2 }]
        }
      ]
    })
    const first = importInvoiceFileContents(db, 'a.json', payload)
    const second = importInvoiceFileContents(db, 'b.json', payload)
    expect(first.created).toHaveLength(1)
    expect(second.created).toHaveLength(0)
    expect(second.skipped).toHaveLength(1)
    expect(listInvoices(db)).toHaveLength(1)
    expect(findInvoiceByExternalId(db, 'same-id')?.invoiceNumber).toBe(first.created[0]?.invoiceNumber)
    db.close()
  })
})

describe('invoice import folder', () => {
  it('moves successful files to erledigt and writes error files to fehler', async () => {
    const db = await createTestDb()
    seedImportData(db)
    const userData = mkdtempSync(join(tmpdir(), 'of-import-'))
    const importDir = join(userData, 'import')
    mkdirSync(join(importDir, 'erledigt'), { recursive: true })
    mkdirSync(join(importDir, 'fehler'), { recursive: true })

    writeFileSync(
      join(importDir, 'ok.json'),
      JSON.stringify({
        version: 1,
        invoices: [
          {
            customer: { number: 'K-0003' },
            items: [{ catalogSku: 'REIN-STD', quantity: 1 }]
          }
        ]
      })
    )
    writeFileSync(join(importDir, 'bad.json'), '{')
    writeFileSync(join(importDir, 'ignore.tmp'), 'nope')

    const results = await processPendingImportFiles(db, userData)
    expect(results.map((result) => result.status).sort()).toEqual(['error', 'success'])
    expect(readdirSync(importDir).filter((name) => name.endsWith('.json'))).toEqual([])
    expect(readdirSync(join(importDir, 'erledigt')).some((name) => name.endsWith('ok.json'))).toBe(true)
    const errorFiles = readdirSync(join(importDir, 'fehler'))
    expect(errorFiles.some((name) => name.endsWith('bad.json'))).toBe(true)
    const errorText = errorFiles.find((name) => name.endsWith('.txt'))
    expect(errorText).toBeTruthy()
    expect(readFileSync(join(importDir, 'fehler', errorText ?? ''), 'utf8')).toMatch(/JSON/)
    expect(listInvoices(db)[0]?.status).toBe('draft')
    db.close()
  })

  it('processes a file while the watcher is already running', async () => {
    const db = await createTestDb()
    seedImportData(db)
    const userData = mkdtempSync(join(tmpdir(), 'of-import-live-'))
    const controller = startInvoiceImportController({ db, userDataPath: userData })
    controller.start()

    const importDir = controller.getImportDir()
    writeFileSync(
      join(importDir, 'live.json'),
      JSON.stringify({
        version: 1,
        invoices: [
          {
            externalId: 'live-1',
            customer: { number: 'K-0003' },
            items: [{ catalogSku: 'REIN-STD', quantity: '1:15' }]
          }
        ]
      })
    )

    const started = Date.now()
    while (Date.now() - started < 8000) {
      if (findInvoiceByExternalId(db, 'live-1')) {
        break
      }
      await new Promise((resolve) => setTimeout(resolve, 150))
    }

    const invoice = findInvoiceByExternalId(db, 'live-1')
    controller.stop()
    expect(invoice?.status).toBe('draft')
    expect(invoice?.items[0]?.quantity).toBe(1.25)
    expect(readdirSync(join(importDir, 'erledigt')).some((name) => name.endsWith('live.json'))).toBe(true)
    db.close()
  })

  it('ignores unfinished temporary files', async () => {
    const db = await createTestDb()
    seedImportData(db)
    const userData = mkdtempSync(join(tmpdir(), 'of-import-tmp-'))
    mkdirSync(join(userData, 'import'), { recursive: true })
    const tempPath = join(userData, 'import', 'pending.json.tmp')
    writeFileSync(tempPath, '{"version":1}')
    const result = await processImportFile(db, userData, tempPath)
    expect(result).toBeNull()
    expect(listInvoices(db)).toHaveLength(0)
    db.close()
  })
})
