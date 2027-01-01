import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildReleaseNotes } from '../scripts/build-release-notes.mjs'
import { stabilizeMacArtifacts } from '../scripts/stabilize-mac-artifacts.mjs'
import {
  DOWNLOAD_LINKS,
  MAC_APPLE_CHIP_DMG,
  MAC_ARM64_ZIP,
  MAC_INTEL_DMG,
  MAC_X64_ZIP,
  WINDOWS_INSTALLER,
  extractChangelogSection,
  prependWhichFileBlock,
  publishedMacArtifactName,
  rewriteUpdateMetadata,
  whichFileReleaseNotesBlock
} from '../scripts/stable-artifacts.mjs'
import { verifyWindowsArtifacts } from '../scripts/verify-windows-artifacts.mjs'

describe('stable download names', () => {
  it('maps versioned and unversioned Mac artifacts to the published names', () => {
    expect(publishedMacArtifactName('OpenFaktura-0.2.0-arm64.dmg')).toBe(MAC_APPLE_CHIP_DMG)
    expect(publishedMacArtifactName('OpenFaktura-arm64.dmg')).toBe(MAC_APPLE_CHIP_DMG)
    expect(publishedMacArtifactName('OpenFaktura-0.2.0-x64.dmg')).toBe(MAC_INTEL_DMG)
    expect(publishedMacArtifactName('OpenFaktura-x64.dmg.blockmap')).toBe(`${MAC_INTEL_DMG}.blockmap`)
    expect(publishedMacArtifactName('OpenFaktura-0.2.0-arm64.zip')).toBe(MAC_ARM64_ZIP)
    expect(publishedMacArtifactName('OpenFaktura-x64.zip.blockmap')).toBe(`${MAC_X64_ZIP}.blockmap`)
    expect(publishedMacArtifactName(WINDOWS_INSTALLER)).toBe(WINDOWS_INSTALLER)
  })

  it('rewrites latest-mac.yml without dropping architecture markers in ZIP names', () => {
    const original = `version: 0.3.0
files:
  - url: OpenFaktura-x64.zip
    sha512: abc
    size: 1
  - url: OpenFaktura-arm64.zip
    sha512: def
    size: 2
  - url: OpenFaktura-x64.dmg
    sha512: ghi
    size: 3
  - url: OpenFaktura-arm64.dmg
    sha512: jkl
    size: 4
path: OpenFaktura-x64.zip
sha512: abc
`
    const rewritten = rewriteUpdateMetadata(original)
    expect(rewritten).toContain(`url: ${MAC_X64_ZIP}`)
    expect(rewritten).toContain(`url: ${MAC_ARM64_ZIP}`)
    expect(rewritten).toContain(`url: ${MAC_INTEL_DMG}`)
    expect(rewritten).toContain(`url: ${MAC_APPLE_CHIP_DMG}`)
    expect(rewritten).toContain('arm64')
    expect(rewritten).toContain('x64')
    expect(rewritten).not.toMatch(/OpenFaktura-\d+\.\d+\.\d+/)
  })

  it('renames Mac files and keeps latest-mac.yml in sync', () => {
    const dir = mkdtempSync(join(tmpdir(), 'openfaktura-mac-'))
    const files = [
      'OpenFaktura-arm64.dmg',
      'OpenFaktura-arm64.dmg.blockmap',
      'OpenFaktura-x64.dmg',
      'OpenFaktura-x64.dmg.blockmap',
      'OpenFaktura-arm64.zip',
      'OpenFaktura-arm64.zip.blockmap',
      'OpenFaktura-x64.zip',
      'OpenFaktura-x64.zip.blockmap'
    ]
    for (const name of files) {
      writeFileSync(join(dir, name), name)
    }
    writeFileSync(
      join(dir, 'latest-mac.yml'),
      `version: 0.3.0
files:
  - url: OpenFaktura-x64.zip
    sha512: abc
    size: 1
  - url: OpenFaktura-arm64.zip
    sha512: def
    size: 2
  - url: OpenFaktura-x64.dmg
    sha512: ghi
    size: 3
  - url: OpenFaktura-arm64.dmg
    sha512: jkl
    size: 4
path: OpenFaktura-x64.zip
sha512: abc
`
    )

    stabilizeMacArtifacts(dir)

    expect(readFileSync(join(dir, MAC_APPLE_CHIP_DMG), 'utf8')).toBe('OpenFaktura-arm64.dmg')
    expect(readFileSync(join(dir, MAC_INTEL_DMG), 'utf8')).toBe('OpenFaktura-x64.dmg')
    expect(readFileSync(join(dir, MAC_ARM64_ZIP), 'utf8')).toBe('OpenFaktura-arm64.zip')
    const yml = readFileSync(join(dir, 'latest-mac.yml'), 'utf8')
    expect(yml).toContain(MAC_APPLE_CHIP_DMG)
    expect(yml).toContain(MAC_INTEL_DMG)
    expect(yml).toContain(MAC_ARM64_ZIP)
    expect(yml).toContain('version: 0.3.0')
  })

  it('accepts Windows updater metadata that points at the stable installer name', () => {
    const dir = mkdtempSync(join(tmpdir(), 'openfaktura-win-'))
    writeFileSync(join(dir, WINDOWS_INSTALLER), 'setup')
    writeFileSync(join(dir, `${WINDOWS_INSTALLER}.blockmap`), 'map')
    writeFileSync(
      join(dir, 'latest.yml'),
      `version: 0.3.0
files:
  - url: ${WINDOWS_INSTALLER}
    sha512: abc
    size: 1
path: ${WINDOWS_INSTALLER}
sha512: abc
`
    )
    expect(verifyWindowsArtifacts(dir)).toContain(WINDOWS_INSTALLER)
  })
})

describe('release notes for laypeople', () => {
  it('puts the file chooser in front of the changelog section', () => {
    const changelog = `# Änderungsprotokoll

## 0.3.0 – 2027-01-15

- Einfachere Downloads

## 0.2.0 – 2026-12-31

- macOS-Version
`
    expect(extractChangelogSection(changelog, '0.3.0')).toContain('Einfachere Downloads')
    const notes = buildReleaseNotes({ changelog, version: '0.3.0' })
    expect(notes.startsWith('## Welche Datei brauche ich?')).toBe(true)
    expect(notes).toContain(WINDOWS_INSTALLER)
    expect(notes).toContain(MAC_APPLE_CHIP_DMG)
    expect(notes).toContain(MAC_INTEL_DMG)
    expect(notes).toContain('Die anderen Dateien brauchst du nicht, sie sind für automatische Updates.')
    expect(notes).toContain('## 0.3.0 – 2027-01-15')
    expect(notes).toContain(DOWNLOAD_LINKS.windows)
  })

  it('does not duplicate the chooser when notes already contain it', () => {
    const existing = `${whichFileReleaseNotesBlock()}\n## 0.2.0 – 2026-12-31\n\n- macOS-Version\n`
    const once = prependWhichFileBlock(existing)
    const twice = prependWhichFileBlock(once)
    expect(twice.match(/Welche Datei brauche ich\?/g)?.length).toBe(1)
  })
})
