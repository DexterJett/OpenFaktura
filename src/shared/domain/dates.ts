export function todayIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysIso(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(year, (month ?? 1) - 1, day ?? 1)
  date.setDate(date.getDate() + days)
  return todayIsoDate(date)
}

export function formatDateDe(isoDate: string): string {
  return formatDate(isoDate, 'de')
}

export function formatDate(isoDate: string, locale: 'de' | 'en' | 'fr' | 'it' | 'pl' | 'pt' = 'de'): string {
  if (!isoDate) {
    return ''
  }
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) {
    return isoDate
  }
  if (locale === 'en') {
    return `${day}/${month}/${year}`
  }
  if (locale === 'pt') {
    return `${day}/${month}/${year}`
  }
  return `${day}.${month}.${year}`
}

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function addMonthsIso(isoDate: string, months: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(year, (month ?? 1) - 1 + months, 1)
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day ?? 1, lastDay))
  return todayIsoDate(date)
}

export function daysBetweenIso(fromDate: string, toDate: string): number {
  const [fromYear, fromMonth, fromDay] = fromDate.split('-').map(Number)
  const [toYear, toMonth, toDay] = toDate.split('-').map(Number)
  const from = Date.UTC(fromYear, (fromMonth ?? 1) - 1, fromDay ?? 1)
  const to = Date.UTC(toYear, (toMonth ?? 1) - 1, toDay ?? 1)
  return Math.round((to - from) / 86_400_000)
}
