import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import {
  extractChangelogSection,
  prependWhichFileBlock,
  whichFileReleaseNotesBlock
} from './stable-artifacts.mjs'

export function buildReleaseNotes({ changelog, version, existingNotes = '' }) {
  const section = version ? extractChangelogSection(changelog, version) : ''
  const body = section || String(existingNotes ?? '').trim()
  if (!body) {
    return whichFileReleaseNotesBlock()
  }
  return prependWhichFileBlock(body)
}

function parseArgs(argv) {
  const options = {
    changelog: 'CHANGELOG.md',
    version: '',
    existing: '',
    out: ''
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--changelog') options.changelog = argv[++i]
    else if (arg === '--version') options.version = argv[++i]
    else if (arg === '--existing') options.existing = argv[++i]
    else if (arg === '--out') options.out = argv[++i]
    else if (arg === '--tag') {
      const tag = argv[++i] ?? ''
      options.version = tag.startsWith('v') ? tag.slice(1) : tag
    }
  }
  if (!options.version && process.env.GITHUB_REF_NAME?.startsWith('v')) {
    options.version = process.env.GITHUB_REF_NAME.slice(1)
  }
  return options
}

function isDirectRun() {
  const entry = process.argv[1]
  return Boolean(entry) && import.meta.url === pathToFileURL(entry).href
}

if (isDirectRun()) {
  const options = parseArgs(process.argv.slice(2))
  const changelog = readFileSync(options.changelog, 'utf8')
  const existingNotes = options.existing ? readFileSync(options.existing, 'utf8') : ''
  const notes = buildReleaseNotes({
    changelog,
    version: options.version,
    existingNotes
  })
  if (options.out) {
    writeFileSync(options.out, notes)
  } else {
    process.stdout.write(notes)
  }
}
