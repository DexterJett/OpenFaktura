import { formatDate } from '../shared/domain/dates'
import { td } from '../shared/i18n/document'
import { resolveDocumentLanguage } from '../shared/i18n/locales'
import type { WorkReportItemInput } from '../shared/types'
import type { AppDatabase } from './db/database'
import { getCustomer } from './db/customersRepo'
import { getSettings } from './db/settingsRepo'
import { listTimeEntries } from './db/timeEntriesRepo'
import { workReportItemsFromOrder } from './db/workReportsRepo'
import { fail } from '../shared/i18n/fail'

export function importWorkReportItemsFromOrder(db: AppDatabase, orderId: number): WorkReportItemInput[] {
  return workReportItemsFromOrder(db, orderId)
}

export function importWorkReportItemsFromTimeEntries(
  db: AppDatabase,
  customerId: number,
  orderId: number | null
): WorkReportItemInput[] {
  const customer = getCustomer(db, customerId)
  const locale = resolveDocumentLanguage({
    customerLanguage: customer?.documentLanguage,
    defaultLanguage: getSettings(db).documentLanguage
  })
  const entries = listTimeEntries(db, {
    customerId,
    orderId: orderId ?? ''
  })
  const items = entries.map((entry) => ({
    description: `${formatDate(entry.workDate, locale)}: ${entry.description}`,
    quantity: entry.durationHours,
    unit: td(locale, 'labels.units.hour')
  }))
  if (!items.length) {
    fail('errors.noTimeToImport')
  }
  return items
}
