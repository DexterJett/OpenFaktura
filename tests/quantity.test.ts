import { describe, expect, it } from 'vitest'
import { calculateLine, calculateTotals } from '../src/shared/domain/vat'
import {
  decimalHoursToHoursMinutes,
  formatQuantity,
  hoursMinutesToDecimalHours,
  isHourUnit
} from '../src/shared/domain/quantity'
import { durationHoursFromTimes, resolveDurationHours, timeEntryNetAmount } from '../src/shared/domain/timeTracking'

describe('hour unit detection', () => {
  it('matches common hour labels case-insensitively', () => {
    expect(isHourUnit('Std.')).toBe(true)
    expect(isHourUnit(' Std ')).toBe(true)
    expect(isHourUnit('Stunde')).toBe(true)
    expect(isHourUnit('Stunden')).toBe(true)
    expect(isHourUnit('h')).toBe(true)
    expect(isHourUnit('H')).toBe(true)
  })

  it('leaves other units as decimal quantities', () => {
    expect(isHourUnit('Pauschale')).toBe(false)
    expect(isHourUnit('Stk.')).toBe(false)
    expect(isHourUnit('m²')).toBe(false)
    expect(isHourUnit('kg')).toBe(false)
  })
})

describe('hours and minutes conversion', () => {
  it('converts stored decimal hours to whole hours and minutes', () => {
    expect(decimalHoursToHoursMinutes(1.5)).toEqual({ hours: 1, minutes: 30 })
    expect(decimalHoursToHoursMinutes(1.25)).toEqual({ hours: 1, minutes: 15 })
    expect(decimalHoursToHoursMinutes(2.9999)).toEqual({ hours: 3, minutes: 0 })
    expect(decimalHoursToHoursMinutes(1 / 3)).toEqual({ hours: 0, minutes: 20 })
    expect(decimalHoursToHoursMinutes(10)).toEqual({ hours: 10, minutes: 0 })
    expect(decimalHoursToHoursMinutes(0.75)).toEqual({ hours: 0, minutes: 45 })
  })

  it('round-trips hours and minutes through decimal hours', () => {
    const samples = [
      { hours: 0, minutes: 20 },
      { hours: 0, minutes: 40 },
      { hours: 1, minutes: 30 },
      { hours: 2, minutes: 45 },
      { hours: 10, minutes: 0 }
    ]

    for (const sample of samples) {
      const decimal = hoursMinutesToDecimalHours(sample.hours, sample.minutes)
      expect(decimalHoursToHoursMinutes(decimal)).toEqual(sample)
    }
  })
})

describe('quantity formatting', () => {
  it('formats hour units as H:MM', () => {
    expect(formatQuantity(1.5, 'Std.')).toBe('1:30')
    expect(formatQuantity(10, 'Stunden')).toBe('10:00')
    expect(formatQuantity(0.75, 'h')).toBe('0:45')
    expect(formatQuantity(hoursMinutesToDecimalHours(0, 20), 'Std.')).toBe('0:20')
    expect(formatQuantity(hoursMinutesToDecimalHours(2, 45), 'Std')).toBe('2:45')
  })

  it('keeps clean decimal formatting for other units', () => {
    expect(formatQuantity(1, 'Stk.')).toBe('1')
    expect(formatQuantity(2.5, 'm²')).toBe('2.5')
    expect(formatQuantity(12.75, 'Pauschale')).toBe('12.75')
  })
})

describe('hour quantity pricing', () => {
  it('prices 20 minutes and 1 hour 30 minutes exactly', () => {
    const twentyMinutes = hoursMinutesToDecimalHours(0, 20)
    const ninetyMinutes = hoursMinutesToDecimalHours(1, 30)

    expect(calculateLine({ quantity: twentyMinutes, unitPrice: 30, vatRate: 0 }).net).toBe(10)
    expect(calculateLine({ quantity: ninetyMinutes, unitPrice: 32.2, vatRate: 0 }).net).toBe(48.3)
  })

  it('keeps VAT totals and CHF 5-Rappen rounding stable for 20 and 40 minutes', () => {
    const twenty = calculateTotals(
      [{ quantity: hoursMinutesToDecimalHours(0, 20), unitPrice: 30, vatRate: 8.1 }],
      { vatMode: 'vat_liable', currency: 'CHF', roundFiveRappen: true }
    )
    expect(twenty.net).toBe(10)
    expect(twenty.vatTotal).toBe(0.81)
    expect(twenty.gross).toBe(10.81)
    expect(twenty.payable).toBe(10.8)

    const forty = calculateTotals(
      [{ quantity: hoursMinutesToDecimalHours(0, 40), unitPrice: 30, vatRate: 8.1 }],
      { vatMode: 'vat_liable', currency: 'CHF', roundFiveRappen: false }
    )
    expect(forty.net).toBe(20)
    expect(forty.vatTotal).toBe(1.62)
    expect(forty.payable).toBe(21.62)
  })
})

describe('time tracking duration precision', () => {
  it('keeps minute precision instead of rounding to hundredths of an hour', () => {
    expect(durationHoursFromTimes('08:00', '08:20')).toBe(hoursMinutesToDecimalHours(0, 20))
    expect(durationHoursFromTimes('08:00', '10:30')).toBe(2.5)
    expect(resolveDurationHours({ startTime: '', endTime: '', durationHours: 1 / 3 })).toBe(
      hoursMinutesToDecimalHours(0, 20)
    )
    expect(timeEntryNetAmount({ durationHours: hoursMinutesToDecimalHours(0, 20), hourlyRate: 30 })).toBe(10)
  })
})
