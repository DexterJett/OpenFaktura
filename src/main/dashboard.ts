import { t, type TranslationKey } from '../shared/i18n'
import { type DashboardStats, type FeatureToggles } from '../shared/types'
import type { AppDatabase } from './db/database'
import { countCatalogItems } from './db/catalogRepo'
import { countCustomers } from './db/customersRepo'
import { countDunningNeeded } from './db/dunningRepo'
import { countOpenInvoices, countOverdueInvoices, sumPaidRevenue } from './db/invoicesRepo'
import { countOrders } from './db/ordersRepo'
import { countQuotes } from './db/quotesRepo'
import { countDueRecurringTemplates } from './db/recurringRepo'
import { countEnabledModules, getSettings } from './db/settingsRepo'
import { countUnbilledTimeEntries } from './db/timeEntriesRepo'
import { countWorkReports } from './db/workReportsRepo'
import { countExpenses } from './db/expensesRepo'

export function getDashboardStats(db: AppDatabase): DashboardStats {
  const settings = getSettings(db)
  const enabled = countEnabledModules(settings)
  return {
    customerCount: countCustomers(db),
    catalogCount: countCatalogItems(db),
    orderCount: countOrders(db),
    openInvoiceCount: countOpenInvoices(db),
    overdueInvoiceCount: countOverdueInvoices(db),
    paidRevenue: sumPaidRevenue(db),
    paidRevenueCurrency: settings.bank.defaultCurrency,
    enabledModuleCount: enabled.count,
    enabledModules: enabled.labels.map((key) =>
      t(`labels.features.${key as keyof FeatureToggles}` as TranslationKey)
    ),
    quoteCount: settings.features.quotes ? countQuotes(db) : 0,
    dueRecurringCount: settings.features.recurring_invoices ? countDueRecurringTemplates(db) : 0,
    dunningNeededCount: settings.features.dunning ? countDunningNeeded(db) : 0,
    unbilledTimeCount: settings.features.time_tracking ? countUnbilledTimeEntries(db) : 0,
    workReportCount: settings.features.work_reports ? countWorkReports(db) : 0,
    expenseCount: settings.features.expenses ? countExpenses(db) : 0
  }
}
