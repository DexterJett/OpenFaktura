import { formatDateDe } from '../shared/domain/dates'
import type { WorkReportItemInput } from '../shared/types'
import type { AppDatabase } from './db/database'
import { listTimeEntries } from './db/timeEntriesRepo'
import { workReportItemsFromOrder } from './db/workReportsRepo'

export function importWorkReportItemsFromOrder(db: AppDatabase, orderId: number): WorkReportItemInput[] {
  return workReportItemsFromOrder(db, orderId)
}

export function importWorkReportItemsFromTimeEntries(
  db: AppDatabase,
  customerId: number,
  orderId: number | null
): WorkReportItemInput[] {
  const entries = listTimeEntries(db, {
    customerId,
    orderId: orderId ?? ''
  })
  const items = entries.map((entry) => ({
    description: `${formatDateDe(entry.workDate)}: ${entry.description}`,
    quantity: entry.durationHours,
    unit: 'Std.'
  }))
  if (!items.length) {
    throw new Error('Es wurden keine Zeiteinträge zum Übernehmen gefunden.')
  }
  return items
}
