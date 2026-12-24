import type { NumberRange } from '../types'

const TOKEN_PATTERN = /\{(prefix|year|yy|number)(?::(\d+))?\}/g

export function formatNumberRange(
  range: NumberRange,
  date: Date = new Date(),
  sequence: number = range.nextNumber
): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new Error('Die laufende Nummer muss eine positive Ganzzahl sein.')
  }

  return range.pattern.replace(TOKEN_PATTERN, (_match, token: string, width?: string) => {
    switch (token) {
      case 'prefix':
        return range.prefix
      case 'year':
        return String(date.getFullYear())
      case 'yy':
        return String(date.getFullYear()).slice(-2)
      case 'number': {
        const padding = width ? Number(width) : range.padding
        return String(sequence).padStart(padding, '0')
      }
      default:
        return ''
    }
  })
}

export function previewNumberRange(range: NumberRange, date: Date = new Date()): string {
  return formatNumberRange(range, date, range.nextNumber)
}

export function incrementNumberRange(range: NumberRange): NumberRange {
  return {
    ...range,
    nextNumber: range.nextNumber + 1
  }
}

export function allocateNumber(
  range: NumberRange,
  date: Date = new Date()
): { value: string; nextRange: NumberRange } {
  return {
    value: formatNumberRange(range, date, range.nextNumber),
    nextRange: incrementNumberRange(range)
  }
}
