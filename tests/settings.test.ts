import { describe, expect, it } from 'vitest'
import { getDashboardStats } from '../src/main/dashboard'
import { getSettings, saveSettings, updateFeatureToggles } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'

describe('settings and module toggles', () => {
  it('persists company data and feature toggles', async () => {
    const db = await createTestDb()
    const current = getSettings(db)
    const saved = saveSettings(db, {
      ...current,
      company: { ...current.company, companyName: 'Reinigung Real', city: 'Vaduz' },
      bank: { ...current.bank, iban: 'LI00 0000 0000 0000 0000 0', defaultCurrency: 'CHF' }
    })

    expect(saved.company.companyName).toBe('Reinigung Real')
    expect(getSettings(db).company.city).toBe('Vaduz')

    const toggled = updateFeatureToggles(db, { quotes: false, dunning: false })
    expect(toggled.features.quotes).toBe(false)
    expect(toggled.features.dunning).toBe(false)
    expect(toggled.features.work_reports).toBe(true)

    const stats = getDashboardStats(db)
    expect(stats.enabledModuleCount).toBe(7)
    expect(stats.enabledModules).not.toContain('Angebote / Offerten')
    db.close()
  })
})
