import { DEFAULT_DUNNING_SETTINGS, DEFAULT_SETTINGS } from '../../shared/defaults'
import { isUiLanguageSetting, parseAppLocale } from '../../shared/i18n/locales'
import type { AppSettings, DunningLevelSettings, DunningSettings, FeatureToggles } from '../../shared/types'
import type { AppDatabase } from './database'

function mergeLevel(
  fallback: DunningLevelSettings,
  raw?: Partial<DunningLevelSettings>
): DunningLevelSettings {
  const graceDays = Number(raw?.graceDays)
  const feeAmount = Number(raw?.feeAmount)
  return {
    graceDays: Number.isFinite(graceDays) && graceDays >= 0 ? graceDays : fallback.graceDays,
    feeAmount: Number.isFinite(feeAmount) && feeAmount >= 0 ? feeAmount : fallback.feeAmount
  }
}

function mergeDunning(raw?: Partial<DunningSettings>): DunningSettings {
  return {
    level1: mergeLevel(DEFAULT_DUNNING_SETTINGS.level1, raw?.level1),
    level2: mergeLevel(DEFAULT_DUNNING_SETTINGS.level2, raw?.level2),
    level3: mergeLevel(DEFAULT_DUNNING_SETTINGS.level3, raw?.level3)
  }
}

function mergeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  return {
    company: { ...DEFAULT_SETTINGS.company, ...raw?.company },
    bank: { ...DEFAULT_SETTINGS.bank, ...raw?.bank },
    vat: {
      ...DEFAULT_SETTINGS.vat,
      ...raw?.vat,
      rates: raw?.vat?.rates?.length ? raw.vat.rates : DEFAULT_SETTINGS.vat.rates
    },
    numberRanges: {
      ...DEFAULT_SETTINGS.numberRanges,
      ...raw?.numberRanges
    },
    features: { ...DEFAULT_SETTINGS.features, ...raw?.features },
    dunning: mergeDunning(raw?.dunning),
    uiLanguage: isUiLanguageSetting(raw?.uiLanguage) ? raw.uiLanguage : DEFAULT_SETTINGS.uiLanguage,
    documentLanguage: parseAppLocale(raw?.documentLanguage, DEFAULT_SETTINGS.documentLanguage),
    importEnabled: raw?.importEnabled !== false
  }
}

export function getSettings(db: AppDatabase): AppSettings {
  const row = db.get<{ payload: string }>('SELECT payload FROM settings WHERE id = 1')
  if (!row) {
    return structuredClone(DEFAULT_SETTINGS)
  }
  return mergeSettings(JSON.parse(row.payload) as Partial<AppSettings>)
}

export function saveSettings(db: AppDatabase, settings: AppSettings): AppSettings {
  const current = getSettings(db)
  const merged = mergeSettings(settings)

  for (const key of Object.keys(merged.numberRanges) as Array<keyof typeof merged.numberRanges>) {
    const incoming = merged.numberRanges[key]
    const existing = current.numberRanges[key]
    if (incoming.nextNumber < existing.nextNumber) {
      merged.numberRanges[key] = { ...incoming, nextNumber: existing.nextNumber }
    }
  }

  db.run('UPDATE settings SET payload = ?, updated_at = ? WHERE id = 1', [
    JSON.stringify(merged),
    new Date().toISOString()
  ])
  db.persist()
  return merged
}

export function updateFeatureToggles(
  db: AppDatabase,
  features: Partial<FeatureToggles>
): AppSettings {
  const current = getSettings(db)
  return saveSettings(db, {
    ...current,
    features: { ...current.features, ...features }
  })
}

export function countEnabledModules(settings: AppSettings): { count: number; labels: string[] } {
  const labels = Object.entries(settings.features)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key)
  return { count: labels.length, labels }
}
