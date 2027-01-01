/** Stable, version-less download names and updater file names. */

export const WINDOWS_INSTALLER = 'OpenFaktura-Setup.exe'
export const WINDOWS_BLOCKMAP = 'OpenFaktura-Setup.exe.blockmap'
export const WINDOWS_UPDATE_YML = 'latest.yml'

export const MAC_APPLE_CHIP_DMG = 'OpenFaktura-Mac-Apple-Chip.dmg'
export const MAC_INTEL_DMG = 'OpenFaktura-Mac-Intel.dmg'
export const MAC_ARM64_ZIP = 'OpenFaktura-arm64.zip'
export const MAC_X64_ZIP = 'OpenFaktura-x64.zip'
export const MAC_UPDATE_YML = 'latest-mac.yml'

export const DOWNLOAD_BASE_URL =
  'https://github.com/DexterJett/OpenFaktura/releases/latest/download'

export const DOWNLOAD_LINKS = {
  windows: `${DOWNLOAD_BASE_URL}/${WINDOWS_INSTALLER}`,
  macAppleChip: `${DOWNLOAD_BASE_URL}/${MAC_APPLE_CHIP_DMG}`,
  macIntel: `${DOWNLOAD_BASE_URL}/${MAC_INTEL_DMG}`
}

/** Files laypeople should download. Other release assets are for in-app updates. */
export const INSTALLER_DOWNLOADS = [
  { label: 'Windows', fileName: WINDOWS_INSTALLER, url: DOWNLOAD_LINKS.windows },
  {
    label: 'Mac mit Apple-Chip (M1 und neuer)',
    fileName: MAC_APPLE_CHIP_DMG,
    url: DOWNLOAD_LINKS.macAppleChip
  },
  {
    label: 'Mac mit Intel-Prozessor',
    fileName: MAC_INTEL_DMG,
    url: DOWNLOAD_LINKS.macIntel
  }
]

/**
 * Map electron-builder output names (with or without version) to the names we publish.
 * ZIP names keep arm64/x64 because electron-updater selects the Mac architecture from the filename.
 */
export function publishedMacArtifactName(fileName) {
  const rules = [
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?arm64\.dmg\.blockmap$/, `${MAC_APPLE_CHIP_DMG}.blockmap`],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?x64\.dmg\.blockmap$/, `${MAC_INTEL_DMG}.blockmap`],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?arm64\.dmg$/, MAC_APPLE_CHIP_DMG],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?x64\.dmg$/, MAC_INTEL_DMG],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?arm64\.zip\.blockmap$/, `${MAC_ARM64_ZIP}.blockmap`],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?x64\.zip\.blockmap$/, `${MAC_X64_ZIP}.blockmap`],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?arm64\.zip$/, MAC_ARM64_ZIP],
    [/^OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?x64\.zip$/, MAC_X64_ZIP]
  ]

  for (const [pattern, published] of rules) {
    if (pattern.test(fileName)) {
      return published
    }
  }
  return fileName
}

export function rewriteUpdateMetadata(contents) {
  return contents.replace(
    /OpenFaktura-(?:\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?-)?(arm64|x64)\.(dmg|zip)/g,
    (_match, arch, ext) => publishedMacArtifactName(`OpenFaktura-${arch}.${ext}`)
  )
}

export function windowsUpdateMetadataPath(contents) {
  const match = contents.match(/^path:\s*(.+)\s*$/m)
  return match ? match[1].trim() : null
}

export function macUpdateMetadataUrls(contents) {
  return [...contents.matchAll(/^\s*-\s*url:\s*(.+)\s*$/gm)].map((match) => match[1].trim())
}

export const WHICH_FILE_HEADING = 'Welche Datei brauche ich?'

export function whichFileReleaseNotesBlock() {
  return [
    `## ${WHICH_FILE_HEADING}`,
    '',
    `- **Windows:** [${WINDOWS_INSTALLER}](${DOWNLOAD_LINKS.windows})`,
    `- **Mac mit Apple-Chip (M1 und neuer):** [${MAC_APPLE_CHIP_DMG}](${DOWNLOAD_LINKS.macAppleChip})`,
    `- **Mac mit Intel-Prozessor:** [${MAC_INTEL_DMG}](${DOWNLOAD_LINKS.macIntel})`,
    '',
    'Die anderen Dateien brauchst du nicht, sie sind für automatische Updates.',
    ''
  ].join('\n')
}

export function prependWhichFileBlock(existingNotes) {
  const body = String(existingNotes ?? '').trim()
  if (body.includes(`## ${WHICH_FILE_HEADING}`)) {
    return `${body}\n`
  }
  if (!body) {
    return whichFileReleaseNotesBlock()
  }
  return `${whichFileReleaseNotesBlock()}\n${body}\n`
}

export function extractChangelogSection(changelog, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const heading = new RegExp(`^## ${escaped}(?:\\s|$)`, 'm')
  const start = changelog.search(heading)
  if (start < 0) {
    return ''
  }
  const fromHeading = changelog.slice(start)
  const next = fromHeading.slice(1).search(/^## /m)
  return (next < 0 ? fromHeading : fromHeading.slice(0, next + 1)).trim()
}
