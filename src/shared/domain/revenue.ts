import { t } from '../i18n'
import type { RevenueOverview, RevenuePeriodPreset, RevenuePeriodQuery } from '../types'
import { isIsoDate, todayIsoDate } from './dates'
import { formatCsvNumber, toCsv } from './csv'
import { fail } from '../i18n/fail'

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
      fail('errors.periodInvalid')
    }
    if (fromDate > toDate) {
      fail('errors.periodOrder')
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
  const key = `labels.months.${Number(monthNumber)}` as
    | 'labels.months.1'
    | 'labels.months.2'
    | 'labels.months.3'
    | 'labels.months.4'
    | 'labels.months.5'
    | 'labels.months.6'
    | 'labels.months.7'
    | 'labels.months.8'
    | 'labels.months.9'
    | 'labels.months.10'
    | 'labels.months.11'
    | 'labels.months.12'
  return `${t(key)} ${year}`
}

export function revenueOverviewToCsv(overview: RevenueOverview): string {
  const summary = toCsv(
    [t('csv.metric'), t('csv.value')],
    [
      [t('csv.periodFrom'), overview.fromDate],
      [t('csv.periodTo'), overview.toDate],
      [t('csv.paidRevenue'), formatCsvNumber(overview.paidRevenue)],
      [t('csv.openReceivables'), formatCsvNumber(overview.openReceivables)],
      [t('csv.overdueReceivables'), formatCsvNumber(overview.overdueReceivables)],
      [t('csv.expenses'), formatCsvNumber(overview.expenses)],
      [t('csv.netBalance'), formatCsvNumber(overview.netBalance)],
      [t('csv.collectedVat'), formatCsvNumber(overview.collectedVat)],
      [t('csv.inputVat'), formatCsvNumber(overview.inputVat)],
      [t('csv.vatBalance'), formatCsvNumber(overview.vatPayable)]
    ]
  )

  const months = toCsv(
    [t('csv.month'), t('csv.income'), t('csv.expenses'), t('csv.balance')],
    overview.months.map((row) => [
      row.label,
      formatCsvNumber(row.paidRevenue),
      formatCsvNumber(row.expenses),
      formatCsvNumber(row.net)
    ])
  )

  return `${summary}\r\n${months}`
}
