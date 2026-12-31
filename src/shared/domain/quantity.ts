const HOUR_UNITS = new Set([
  'std.',
  'std',
  'stunde',
  'stunden',
  'h',
  'hr',
  'hrs',
  'hrs.',
  'heure',
  'heures',
  'ora',
  'ore',
  'godz',
  'godz.',
  'godzina',
  'godziny',
  'hora',
  'horas'
])

export function isHourUnit(unit: string): boolean {
  return HOUR_UNITS.has(unit.trim().toLowerCase())
}

export function decimalHoursToHoursMinutes(decimalHours: number): { hours: number; minutes: number } {
  if (!Number.isFinite(decimalHours) || decimalHours <= 0) {
    return { hours: 0, minutes: 0 }
  }

  const totalMinutes = Math.round(decimalHours * 60)
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60
  }
}

export function hoursMinutesToDecimalHours(hours: number, minutes: number): number {
  const safeHours = Number.isFinite(hours) ? hours : 0
  const safeMinutes = Number.isFinite(minutes) ? minutes : 0
  return safeHours + safeMinutes / 60
}

export function formatQuantity(quantity: number, unit: string): string {
  if (!Number.isFinite(quantity)) {
    return '0'
  }

  if (isHourUnit(unit)) {
    const { hours, minutes } = decimalHoursToHoursMinutes(quantity)
    return `${hours}:${String(minutes).padStart(2, '0')}`
  }

  return formatDecimalQuantity(quantity)
}

function formatDecimalQuantity(quantity: number): string {
  const cleaned = Number(quantity.toFixed(10))
  if (Number.isInteger(cleaned)) {
    return String(cleaned)
  }
  return String(cleaned)
}
