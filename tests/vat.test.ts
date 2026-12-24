import { describe, expect, it } from 'vitest'
import { formatMoney, roundMoney, roundToFiveRappen } from '../src/shared/domain/money'
import { calculateLine, calculateTotals } from '../src/shared/domain/vat'

describe('VAT and money helpers', () => {
  it('rounds CHF amounts to 5 Rappen when enabled', () => {
    expect(roundToFiveRappen(10.02)).toBe(10)
    expect(roundToFiveRappen(10.03)).toBe(10.05)
    expect(roundMoney(10.03, 'CHF', true)).toBe(10.05)
    expect(roundMoney(10.03, 'EUR', true)).toBe(10.03)
  })

  it('calculates line and document totals with VAT buckets', () => {
    const line = calculateLine({ quantity: 2, unitPrice: 48, vatRate: 8.1 })
    expect(line.net).toBe(96)
    expect(line.vat).toBe(7.78)
    expect(line.gross).toBe(103.78)

    const totals = calculateTotals(
      [
        { quantity: 2, unitPrice: 48, vatRate: 8.1 },
        { quantity: 1, unitPrice: 20, vatRate: 2.6 }
      ],
      { vatMode: 'vat_liable', currency: 'CHF', roundFiveRappen: true }
    )

    expect(totals.net).toBe(116)
    expect(totals.vatTotal).toBe(8.3)
    expect(totals.gross).toBe(124.3)
    expect(totals.payable).toBe(124.3)
    expect(totals.vatByRate).toHaveLength(2)
  })

  it('zeros VAT for Kleinunternehmen and formats Swiss currency', () => {
    const totals = calculateTotals([{ quantity: 1, unitPrice: 100, vatRate: 8.1 }], {
      vatMode: 'not_vat_liable',
      currency: 'CHF',
      roundFiveRappen: false
    })
    expect(totals.vatTotal).toBe(0)
    expect(totals.payable).toBe(100)
    expect(formatMoney(1234.5, 'CHF')).toContain('1')
  })
})
