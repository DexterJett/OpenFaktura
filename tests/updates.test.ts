import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { APP_LOCALES, getCatalog } from '../src/shared/i18n'
import { isDeveloperIdApplicationSignature, isMacSignatureError } from '../src/shared/macSignature'
import {
  createInitialUpdateState,
  manualUpdateFeedback,
  shouldShowUpdateBanner,
  updateBannerTitle,
  updatePrimaryActionLabel,
  WINDOWS_SILENT_UPDATE_INSTALL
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

  it('asks to restart and update after the download, with a save reminder', () => {
    const state = {
      ...createInitialUpdateState('0.1.0', true),
      status: 'downloaded' as const,
      availableVersion: '0.1.1'
    }
    expect(updatePrimaryActionLabel(state)).toBe('Neu starten & aktualisieren')
    expect(manualUpdateFeedback(state)).toBe('Version 0.1.1 ist bereit zur Aktualisierung.')
    expect(updateBannerTitle(state)).toBe('Version 0.1.1 ist bereit')
  })

  it('uses silent Windows install flags so the NSIS wizard stays hidden', () => {
    expect(WINDOWS_SILENT_UPDATE_INSTALL).toEqual({
      isSilent: true,
      isForceRunAfter: true
    })
  })

  it('keeps the assisted per-user NSIS installer for first-time setup', () => {
    const config = readFileSync('electron-builder.yml', 'utf8')
    expect(config).toMatch(/oneClick:\s*false/)
    expect(config).toMatch(/perMachine:\s*false/)
    expect(config).toMatch(/allowElevation:\s*true/)
    expect(config).toMatch(/allowToChangeInstallationDirectory:\s*true/)
    expect(config).toMatch(/deleteAppDataOnUninstall:\s*false/)
    expect(config).toMatch(/createDesktopShortcut:\s*true/)
    expect(config).toMatch(/createStartMenuShortcut:\s*true/)
  })

  it('uses update wording instead of install wording in every language', () => {
    for (const locale of APP_LOCALES) {
      const updates = getCatalog(locale).updates
      expect(updates.restartAndUpdate.toLowerCase()).not.toMatch(/install/)
      expect(updates.restartAndUpdate.length).toBeGreaterThan(0)
      expect(updates.unsavedHint.length).toBeGreaterThan(0)
      expect(updates.applying.length).toBeGreaterThan(0)
    }
    expect(getCatalog('de').updates.restartAndUpdate).toBe('Neu starten & aktualisieren')
    expect(getCatalog('de').updates.downloadingFallback).toBe('Update wird heruntergeladen …')
    expect(getCatalog('de').updates.applying).toBe('OpenFaktura wird aktualisiert und startet gleich neu.')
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
