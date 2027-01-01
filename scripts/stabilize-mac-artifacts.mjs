import { readdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  MAC_APPLE_CHIP_DMG,
  MAC_ARM64_ZIP,
  MAC_INTEL_DMG,
  MAC_UPDATE_YML,
  MAC_X64_ZIP,
  macUpdateMetadataUrls,
  publishedMacArtifactName,
  rewriteUpdateMetadata
} from './stable-artifacts.mjs'

const REQUIRED_MAC_FILES = [
  MAC_APPLE_CHIP_DMG,
  `${MAC_APPLE_CHIP_DMG}.blockmap`,
  MAC_INTEL_DMG,
  `${MAC_INTEL_DMG}.blockmap`,
  MAC_ARM64_ZIP,
  `${MAC_ARM64_ZIP}.blockmap`,
  MAC_X64_ZIP,
  `${MAC_X64_ZIP}.blockmap`,
  MAC_UPDATE_YML
]

export function stabilizeMacArtifacts(releaseDir) {
  const entries = readdirSync(releaseDir)
  for (const fileName of entries) {
    const published = publishedMacArtifactName(fileName)
    if (published === fileName) {
      continue
    }
    const from = join(releaseDir, fileName)
    const to = join(releaseDir, published)
    if (existsSync(to)) {
      throw new Error(`Zieldatei existiert bereits: ${published}`)
    }
    renameSync(from, to)
    console.log(`Umbenannt: ${fileName} → ${published}`)
  }

  const ymlPath = join(releaseDir, MAC_UPDATE_YML)
  if (!existsSync(ymlPath)) {
    throw new Error(`${MAC_UPDATE_YML} fehlt in ${releaseDir}`)
  }
  const original = readFileSync(ymlPath, 'utf8')
  const rewritten = rewriteUpdateMetadata(original)
  if (rewritten !== original) {
    writeFileSync(ymlPath, rewritten)
    console.log(`${MAC_UPDATE_YML} auf stabile Dateinamen aktualisiert.`)
  }

  const missing = REQUIRED_MAC_FILES.filter((name) => !existsSync(join(releaseDir, name)))
  if (missing.length > 0) {
    throw new Error(`Fehlende Mac-Artefakte: ${missing.join(', ')}`)
  }

  const urls = macUpdateMetadataUrls(readFileSync(ymlPath, 'utf8'))
  const expectedUrls = [MAC_ARM64_ZIP, MAC_X64_ZIP, MAC_APPLE_CHIP_DMG, MAC_INTEL_DMG]
  for (const expected of expectedUrls) {
    if (!urls.includes(expected)) {
      throw new Error(`${MAC_UPDATE_YML} enthält ${expected} nicht. Gefunden: ${urls.join(', ')}`)
    }
  }
  if (urls.some((url) => /\d+\.\d+\.\d+/.test(url))) {
    throw new Error(`${MAC_UPDATE_YML} enthält noch versionierte Dateinamen: ${urls.join(', ')}`)
  }
  if (!urls.some((url) => url.includes('arm64')) || !urls.some((url) => url.includes('x64'))) {
    throw new Error(`${MAC_UPDATE_YML} muss ZIP-Namen mit arm64 und x64 enthalten, sonst findet der Mac-Updater die Architektur nicht.`)
  }

  return REQUIRED_MAC_FILES
}

function isDirectRun() {
  const entry = process.argv[1]
  return Boolean(entry) && import.meta.url === pathToFileURL(entry).href
}

if (isDirectRun()) {
  const releaseDir = process.argv[2] || 'release'
  try {
    stabilizeMacArtifacts(releaseDir)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
