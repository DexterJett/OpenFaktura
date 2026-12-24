import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/shared/defaults'
import { getQrBillReadiness } from '../src/shared/domain/qrBill'
import { isInvoiceOverdue } from '../src/shared/domain/overdue'

describe('QR-bill readiness and overdue helper', () => {
  it('lists missing creditor fields when QR-bill is enabled', () => {
    const readiness = getQrBillReadiness(DEFAULT_SETTINGS)
    expect(readiness.enabled).toBe(true)
    expect(readiness.ready).toBe(false)
    expect(readiness.missingFields).toEqual(
      expect.arrayContaining(['Firmenname', 'Strasse', 'PLZ', 'Ort', 'IBAN oder QR-IBAN'])
    )
    expect(readiness.message).toContain('QR-Rechnung')
  })

  it('is ready when creditor data and IBAN are present', () => {
    const readiness = getQrBillReadiness({
      ...DEFAULT_SETTINGS,
      company: {
        ...DEFAULT_SETTINGS.company,
        companyName: 'Reinigung Real',
        street: 'Landstrasse 10',
        zip: '9490',
        city: 'Vaduz',
        country: 'LI'
      },
      bank: {
        ...DEFAULT_SETTINGS.bank,
        iban: 'LI21088100002324013AA'
      }
    })
    expect(readiness.ready).toBe(true)
  })

  it('does not treat paid invoices as overdue', () => {
    expect(isInvoiceOverdue({ status: 'paid', dueDate: '2020-01-01' }, '2026-03-01')).toBe(false)
    expect(isInvoiceOverdue({ status: 'open', dueDate: '2020-01-01' }, '2026-03-01')).toBe(true)
  })
})
