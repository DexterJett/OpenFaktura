import type {
  CalculationLineInput,
  CalculationLineResult,
  CalculationTotals,
  CurrencyCode,
  VatMode
} from '../types'
import { roundHalfUp, roundMoney } from './money'

export function effectiveVatRate(vatMode: VatMode, vatRate: number): number {
  return vatMode === 'not_vat_liable' ? 0 : vatRate
}

export function calculateLine(
  input: CalculationLineInput,
  vatMode: VatMode = 'vat_liable'
): CalculationLineResult {
  const net = roundHalfUp(input.quantity * input.unitPrice, 2)
  const rate = effectiveVatRate(vatMode, input.vatRate)
  const vat = roundHalfUp(net * (rate / 100), 2)
  const gross = roundHalfUp(net + vat, 2)
  return { net, vat, gross }
}

export function calculateTotals(
  lines: CalculationLineInput[],
  options: {
    vatMode?: VatMode
    currency?: CurrencyCode
    roundFiveRappen?: boolean
  } = {}
): CalculationTotals {
  const vatMode = options.vatMode ?? 'vat_liable'
  const currency = options.currency ?? 'CHF'
  const roundFiveRappen = options.roundFiveRappen ?? currency === 'CHF'

  const vatMap = new Map<number, { rate: number; net: number; vat: number }>()
  let net = 0
  let vatTotal = 0

  for (const line of lines) {
    const calculated = calculateLine(line, vatMode)
    const rate = effectiveVatRate(vatMode, line.vatRate)
    net = roundHalfUp(net + calculated.net, 2)
    vatTotal = roundHalfUp(vatTotal + calculated.vat, 2)

    const bucket = vatMap.get(rate) ?? { rate, net: 0, vat: 0 }
    bucket.net = roundHalfUp(bucket.net + calculated.net, 2)
    bucket.vat = roundHalfUp(bucket.vat + calculated.vat, 2)
    vatMap.set(rate, bucket)
  }

  const gross = roundHalfUp(net + vatTotal, 2)
  const payable = roundMoney(gross, currency, roundFiveRappen)

  return {
    net,
    vatTotal,
    gross,
    payable,
    vatByRate: [...vatMap.values()].sort((a, b) => b.rate - a.rate)
  }
}
