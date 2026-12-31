import { describe, expect, it } from 'vitest'
import { isDeveloperIdApplicationSignature, isMacSignatureError } from '../src/shared/macSignature'
import {
  createInitialUpdateState,
  manualUpdateFeedback,
  shouldShowUpdateBanner,
  updateBannerTitle,
  updatePrimaryActionLabel
} from '../src/shared/updates'

describe('update UI helpers', () => {
  it('marks unpackaged apps as unsupported', () => {
    const state = createInitialUpdateState('0.1.0', false)
    expect(state.status).toBe('unsupported')
    expect(state.packaged).toBe(false)
    expect(state.canAutoInstall).toBe(false)
    expect(shouldShowUpdateBanner(state)).toBe(false)
    expect(manualUpdateFeedback(state)).toContain('installierten Desktop-App')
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

  it('points unsigned Mac builds to the release page instead of auto-install', () => {
    const state = {
      ...createInitialUpdateState('0.1.0', true, false),
      status: 'available' as const,
      availableVersion: '0.1.1'
    }
    expect(state.canAutoInstall).toBe(false)
    expect(updatePrimaryActionLabel(state)).toBe('Download-Seite öffnen')
    expect(manualUpdateFeedback(state)).toContain('Release-Seite')
  })
})

describe('macOS signature helpers', () => {
  it('accepts a Developer ID Application signature', () => {
    const output = `
      Identifier=ch.openfaktura.app
      Authority=Developer ID Application: Example GmbH (TEAMID1234)
      TeamIdentifier=TEAMID1234
    `
    expect(isDeveloperIdApplicationSignature(output)).toBe(true)
  })

  it('rejects unsigned and ad-hoc signatures', () => {
    expect(isDeveloperIdApplicationSignature('code object is not signed at all')).toBe(false)
    expect(isDeveloperIdApplicationSignature('Signature=adhoc')).toBe(false)
  })

  it('recognizes updater signature failures', () => {
    expect(isMacSignatureError(new Error('Could not get code signature for running application'))).toBe(true)
    expect(isMacSignatureError(new Error('network timeout'))).toBe(false)
  })
})
