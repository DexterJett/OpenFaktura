import type { RevenueOverview, RevenuePeriodPreset, RevenuePeriodQuery } from '../types'
import { isIsoDate, todayIsoDate } from './dates'
import { formatCsvNumber, toCsv } from './csv'

export interface ResolvedRevenuePeriod {
  preset: RevenuePeriodPreset
  fromDate: string
  toDate: string
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function resolveRevenuePeriod(query: RevenuePeriodQuery, fallbackToday = todayIsoDate()): ResolvedRevenuePeriod {
  const today = query.today && isIsoDate(query.today) ? query.today : fallbackToday
  const [year, month] = today.split('-').map(Number)

  if (query.preset === 'custom') {
    const fromDate = query.fromDate?.trim() ?? ''
    const toDate = query.toDate?.trim() ?? ''
    if (!isIsoDate(fromDate) || !isIsoDate(toDate)) {
      throw new Error('Bitte einen gültigen Zeitraum angeben.')
    }
    if (fromDate > toDate) {
      throw new Error('Das Startdatum darf nicht nach dem Enddatum liegen.')
    }
    return { preset: 'custom', fromDate, toDate }
  }

  if (query.preset === 'current_month') {
    return {
      preset: query.preset,
      fromDate: `${year}-${pad(month)}-01`,
      toDate: `${year}-${pad(month)}-${pad(lastDayOfMonth(year, month))}`
    }
  }

  if (query.preset === 'current_quarter') {
    const quarterStartMonth = Math.floor((month - 1) / 3) * 3 + 1
    const quarterEndMonth = quarterStartMonth + 2
    return {
      preset: query.preset,
      fromDate: `${year}-${pad(quarterStartMonth)}-01`,
      toDate: `${year}-${pad(quarterEndMonth)}-${pad(lastDayOfMonth(year, quarterEndMonth))}`
    }
  }

  if (query.preset === 'last_year') {
    return {
      preset: query.preset,
      fromDate: `${year - 1}-01-01`,
      toDate: `${year - 1}-12-31`
    }
  }

  return {
    preset: 'current_year',
    fromDate: `${year}-01-01`,
    toDate: `${year}-12-31`
  }
}

export function monthsInRange(fromDate: string, toDate: string): string[] {
  const months: string[] = []
  let year = Number(fromDate.slice(0, 4))
  let month = Number(fromDate.slice(5, 7))
  const endYear = Number(toDate.slice(0, 4))
  const endMonth = Number(toDate.slice(5, 7))
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${pad(month)}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return months
}

export function monthLabelDe(month: string): string {
  const [year, monthNumber] = month.split('-')
  const labels = [
    'Januar',
    'Februar',
    'März',
    'April',
    'Mai',
    'Juni',
    'Juli',
    'August',
    'September',
    'Oktober',
    'November',
    'Dezember'
  ]
  return `${labels[Number(monthNumber) - 1] ?? month} ${year}`
}

export function revenueOverviewToCsv(overview: RevenueOverview): string {
  const summary = toCsv(
    ['Kennzahl', 'Wert'],
    [
      ['Zeitraum von', overview.fromDate],
      ['Zeitraum bis', overview.toDate],
      ['Bezahlte Einnahmen', formatCsvNumber(overview.paidRevenue)],
      ['Offene Forderungen', formatCsvNumber(overview.openReceivables)],
      ['Überfällige Forderungen', formatCsvNumber(overview.overdueReceivables)],
      ['Ausgaben', formatCsvNumber(overview.expenses)],
      ['Netto-Überschuss', formatCsvNumber(overview.netBalance)],
      ['Eingenommene MWST', formatCsvNumber(overview.collectedVat)],
      ['Vorsteuer', formatCsvNumber(overview.inputVat)],
      ['MWST-Saldo', formatCsvNumber(overview.vatPayable)]
    ]
  )

  const months = toCsv(
    ['Monat', 'Einnahmen', 'Ausgaben', 'Saldo'],
    overview.months.map((row) => [
      row.label,
      formatCsvNumber(row.paidRevenue),
      formatCsvNumber(row.expenses),
      formatCsvNumber(row.net)
    ])
  )

  return `${summary}\r\n${months}`
}
