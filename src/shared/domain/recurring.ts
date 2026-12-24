import type { RecurringInterval } from '../types'
import { addDaysIso, addMonthsIso } from './dates'

export function advanceRecurringDate(isoDate: string, interval: RecurringInterval): string {
  switch (interval) {
    case 'weekly':
      return addDaysIso(isoDate, 7)
    case 'biweekly':
      return addDaysIso(isoDate, 14)
    case 'monthly':
      return addMonthsIso(isoDate, 1)
    case 'quarterly':
      return addMonthsIso(isoDate, 3)
    case 'yearly':
      return addMonthsIso(isoDate, 12)
  }
}

export function isRecurringDue(
  template: { active: boolean; nextRunDate: string; endDate: string },
  today: string
): boolean {
  if (!template.active || !template.nextRunDate) {
    return false
  }
  if (template.nextRunDate > today) {
    return false
  }
  if (template.endDate && template.nextRunDate > template.endDate) {
    return false
  }
  return true
}
