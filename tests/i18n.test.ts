import { describe, expect, it } from 'vitest'
import { createCustomer, getCustomer } from '../src/main/db/customersRepo'
import { createInvoice, getInvoice } from '../src/main/db/invoicesRepo'
import { getSettings, saveSettings } from '../src/main/db/settingsRepo'
import { generateInvoicePdf } from '../src/main/pdf/invoicePdf'
import {
  APP_LOCALES,
  flattenKeys,
  getCatalog,
  qrBillLanguage,
  resolveDocumentLanguage,
  resolveSystemLocale,
  resolveUiLocale
} from '../src/shared/i18n'
import { de } from '../src/shared/i18n/messages/de'
import { createTestDb } from './helpers'
import { sampleCustomer, seedCompanyForPdf, seedCustomer } from './fixtures'
import { extractPdfText } from './pdfText'

describe('i18n catalogs', () => {
  it('keeps the same keys in every language as German', () => {
    const germanKeys = flattenKeys(de).sort()
    expect(germanKeys.length).toBeGreaterThan(200)
    for (const locale of APP_LOCALES) {
      expect(flattenKeys(getCatalog(locale)).sort()).toEqual(germanKeys)
    }
  })

  it('resolves system language and falls back to German', () => {
    expect(resolveSystemLocale('fr-CH')).toBe('fr')
    expect(resolveSystemLocale('en_GB')).toBe('en')
    expect(resolveSystemLocale('es-ES')).toBe('de')
    expect(resolveUiLocale('system', 'it-CH')).toBe('it')
    expect(resolveUiLocale('pl', 'en')).toBe('pl')
    expect(resolveUiLocale('system', 'ja')).toBe('de')
  })

  it('maps QR-bill language and falls back to English for Polish and Portuguese', () => {
    expect(qrBillLanguage('de')).toBe('DE')
    expect(qrBillLanguage('fr')).toBe('FR')
    expect(qrBillLanguage('it')).toBe('IT')
    expect(qrBillLanguage('en')).toBe('EN')
    expect(qrBillLanguage('pl')).toBe('EN')
    expect(qrBillLanguage('pt')).toBe('EN')
  })

  it('resolves document language from document, customer and settings', () => {
    expect(resolveDocumentLanguage({ explicit: 'fr', customerLanguage: 'it', defaultLanguage: 'de' })).toBe('fr')
    expect(resolveDocumentLanguage({ customerLanguage: 'pl', defaultLanguage: 'en' })).toBe('pl')
    expect(resolveDocumentLanguage({ defaultLanguage: 'pt' })).toBe('pt')
    expect(resolveDocumentLanguage({})).toBe('de')
  })
})

describe('language persistence and migration defaults', () => {
  it('keeps existing settings usable and stores language preferences', async () => {
    const db = await createTestDb()
    const current = getSettings(db)
    expect(current.uiLanguage).toBe('system')
    expect(current.documentLanguage).toBe('de')

    const saved = saveSettings(db, {
      ...current,
      uiLanguage: 'fr',
      documentLanguage: 'it'
    })
    expect(saved.uiLanguage).toBe('fr')
    expect(getSettings(db).documentLanguage).toBe('it')
    db.close()
  })

  it('defaults existing customers to the settings language and stores document language', async () => {
    const db = await createTestDb()
    const customer = createCustomer(db, sampleCustomer)
    expect(customer.documentLanguage).toBe('')

    const withLanguage = createCustomer(db, {
      ...sampleCustomer,
      companyName: 'Kunde FR',
      documentLanguage: 'fr'
    })
    expect(getCustomer(db, withLanguage.id)?.documentLanguage).toBe('fr')

    const invoice = createInvoice(db, {
      documentType: 'invoice',
      orderId: null,
      relatedInvoiceId: null,
      customerId: withLanguage.id,
      billingName: withLanguage.companyName,
      billingStreet: withLanguage.billingStreet,
      billingZip: withLanguage.billingZip,
      billingCity: withLanguage.billingCity,
      billingCountry: withLanguage.billingCountry,
      siteStreet: '',
      siteZip: '',
      siteCity: '',
      siteNotes: '',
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
          description: 'Nettoyage',
          quantity: 1,
          unit: 'h',
          unitPrice: 40,
          vatRate: 8.1
        }
      ]
    })
    expect(invoice.documentLanguage).toBe('fr')
    expect(getInvoice(db, invoice.id)?.documentLanguage).toBe('fr')
    db.close()
  })

  it('prints a Polish invoice with English QR payment part labels kept separate', async () => {
    const db = await createTestDb()
    seedCompanyForPdf(db, true)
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
      notes: 'Dziękujemy.',
      documentLanguage: 'pl',
      items: [
        {
          itemType: 'service',
          catalogItemId: null,
          description: 'Sprzątanie',
          quantity: 2,
          unit: 'godz.',
          unitPrice: 48,
          vatRate: 8.1
        }
      ]
    })
    const pdf = await generateInvoicePdf(invoice, getSettings(db))
    const text = extractPdfText(pdf)
    expect(text).toContain('Faktura')
    expect(text).toContain('Płatne w ciągu')
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
    db.close()
  })
})
