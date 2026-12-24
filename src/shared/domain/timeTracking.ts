import type { AppSettings, Customer, TimeEntry, TimeEntryInput } from '../types'
import { todayIsoDate } from './dates'
import { defaultVatRate } from './documents'
import { roundHalfUp } from './money'
import { decimalHoursToHoursMinutes, hoursMinutesToDecimalHours } from './quantity'

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

export function isClockTime(value: string): boolean {
  return TIME_PATTERN.test(value)
}

export function durationHoursFromTimes(startTime: string, endTime: string): number {
  if (!isClockTime(startTime) || !isClockTime(endTime)) {
    throw new Error('Start- und Endzeit müssen im Format HH:MM angegeben werden.')
  }
  const [startHour, startMinute] = startTime.split(':').map(Number)
  const [endHour, endMinute] = endTime.split(':').map(Number)
  const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute)
  if (minutes <= 0) {
    throw new Error('Die Endzeit muss nach der Startzeit liegen.')
  }
  return hoursMinutesToDecimalHours(0, minutes)
}

export function resolveDurationHours(input: Pick<TimeEntryInput, 'startTime' | 'endTime' | 'durationHours'>): number {
  const startTime = input.startTime.trim()
  const endTime = input.endTime.trim()
  if (startTime && endTime) {
    return durationHoursFromTimes(startTime, endTime)
  }
  const duration = Number(input.durationHours)
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error('Bitte Stunden oder eine gültige Start- und Endzeit angeben.')
  }
  const { hours, minutes } = decimalHoursToHoursMinutes(duration)
  const snapped = hoursMinutesToDecimalHours(hours, minutes)
  if (snapped <= 0) {
    throw new Error('Bitte Stunden oder eine gültige Start- und Endzeit angeben.')
  }
  return snapped
}

export function emptyTimeEntry(settings: AppSettings, customer?: Customer | null): TimeEntryInput {
  return {
    customerId: customer?.id ?? 0,
    orderId: null,
    workDate: todayIsoDate(),
    startTime: '',
    endTime: '',
    durationHours: 1,
    hourlyRate: 0,
    vatRate: defaultVatRate(settings),
    description: '',
    billable: true,
    notes: ''
  }
}

export function timeEntryNetAmount(entry: Pick<TimeEntry, 'durationHours' | 'hourlyRate'>): number {
  return roundHalfUp(entry.durationHours * entry.hourlyRate, 2)
}
