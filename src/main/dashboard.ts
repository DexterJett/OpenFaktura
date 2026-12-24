import { FEATURE_LABELS, type DashboardStats } from '../shared/types'
import type { AppDatabase } from './db/database'
import { countCatalogItems } from './db/catalogRepo'
import { countCustomers } from './db/customersRepo'
import { countEnabledModules, getSettings } from './db/settingsRepo'

export function getDashboardStats(db: AppDatabase): DashboardStats {
  const settings = getSettings(db)
  const enabled = countEnabledModules(settings)
  return {
    customerCount: countCustomers(db),
    catalogCount: countCatalogItems(db),
    enabledModuleCount: enabled.count,
    enabledModules: enabled.labels.map((key) => FEATURE_LABELS[key as keyof typeof FEATURE_LABELS] ?? key)
  }
}
