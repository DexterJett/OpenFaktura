import { describe, expect, it } from 'vitest'
import {
  createInitialUpdateState,
  manualUpdateFeedback,
  shouldShowUpdateBanner,
  updateBannerTitle
} from '../src/shared/updates'

describe('update UI helpers', () => {
  it('marks unpackaged apps as unsupported', () => {
    const state = createInitialUpdateState('0.1.0', false)
    expect(state.status).toBe('unsupported')
    expect(state.packaged).toBe(false)
    expect(shouldShowUpdateBanner(state)).toBe(false)
    expect(manualUpdateFeedback(state)).toContain('installierten Windows-App')
  })

  it('shows the banner only for available, downloading or downloaded updates', () => {
    const available = {
      ...createInitialUpdateState('0.1.0', true),
      status: 'available' as const,
      availableVersion: '0.1.1'
    }
    expect(shouldShowUpdateBanner(available)).toBe(true)
    expect(updateBannerTitle(available)).toBe('Version 0.1.1 verfügbar')
    expect(shouldShowUpdateBanner({ ...available, status: 'not-available' })).toBe(false)
    expect(shouldShowUpdateBanner({ ...available, status: 'error' })).toBe(false)
  })

  it('describes a current installation after a manual check', () => {
    const state = {
      ...createInitialUpdateState('0.1.0', true),
      status: 'not-available' as const
    }
    expect(manualUpdateFeedback(state)).toBe('OpenFaktura ist aktuell (Version 0.1.0).')
  })
})
