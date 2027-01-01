import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  WINDOWS_BLOCKMAP,
  WINDOWS_INSTALLER,
  WINDOWS_UPDATE_YML,
  windowsUpdateMetadataPath
} from './stable-artifacts.mjs'

export function verifyWindowsArtifacts(releaseDir) {
  const required = [WINDOWS_INSTALLER, WINDOWS_BLOCKMAP, WINDOWS_UPDATE_YML]
  const missing = required.filter((name) => !existsSync(join(releaseDir, name)))
  if (missing.length > 0) {
    throw new Error(`Fehlende Windows-Artefakte: ${missing.join(', ')}`)
  }

  const yml = readFileSync(join(releaseDir, WINDOWS_UPDATE_YML), 'utf8')
  const artifactPath = windowsUpdateMetadataPath(yml)
  if (artifactPath !== WINDOWS_INSTALLER) {
    throw new Error(
      `${WINDOWS_UPDATE_YML} muss auf ${WINDOWS_INSTALLER} zeigen, gefunden: ${artifactPath ?? 'kein path'}`
    )
  }
  if (!yml.includes(`url: ${WINDOWS_INSTALLER}`)) {
    throw new Error(`${WINDOWS_UPDATE_YML} listet ${WINDOWS_INSTALLER} nicht unter files.`)
  }
  if (!/^version:\s*\d+\.\d+\.\d+/m.test(yml)) {
    throw new Error(`${WINDOWS_UPDATE_YML} enthält keine Versionsnummer.`)
  }
  if (!/sha512:\s*\S+/.test(yml)) {
    throw new Error(`${WINDOWS_UPDATE_YML} enthält keine sha512-Prüfsumme.`)
  }
  return required
}

function isDirectRun() {
  const entry = process.argv[1]
  return Boolean(entry) && import.meta.url === pathToFileURL(entry).href
}

if (isDirectRun()) {
  const releaseDir = process.argv[2] || 'release'
  try {
    verifyWindowsArtifacts(releaseDir)
    console.log('Windows-Artefakte und latest.yml sind konsistent.')
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
  }
}
