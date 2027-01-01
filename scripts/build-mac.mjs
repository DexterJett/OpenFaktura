import { spawnSync } from 'node:child_process'

const signingSecrets = [
  'CSC_LINK',
  'CSC_KEY_PASSWORD',
  'APPLE_ID',
  'APPLE_APP_SPECIFIC_PASSWORD',
  'APPLE_TEAM_ID'
]

function hasValue(name) {
  return Boolean(process.env[name] && String(process.env[name]).trim())
}

const signingEnabled = signingSecrets.every(hasValue)
const args = ['electron-builder', '--mac', '--publish', 'never']

if (signingEnabled) {
  args.push('-c.mac.hardenedRuntime=true', '-c.mac.notarize=true')
  console.log('macOS-Build: Signierung und Notarisierung sind aktiv.')
} else {
  const missing = signingSecrets.filter((name) => !hasValue(name))
  for (const name of signingSecrets) {
    delete process.env[name]
  }
  process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
  args.push('-c.mac.identity=null', '-c.mac.hardenedRuntime=false', '-c.mac.notarize=false')
  console.log(
    `macOS-Build: unsigniert (fehlende Secrets: ${missing.join(', ') || 'keine'}). CSC_IDENTITY_AUTO_DISCOVERY=false.`
  )
}

const result = spawnSync('npx', args, {
  stdio: 'inherit',
  env: process.env,
  shell: process.platform === 'win32'
})

if ((result.status ?? 1) !== 0) {
  process.exit(result.status ?? 1)
}

const rename = spawnSync(process.execPath, ['scripts/stabilize-mac-artifacts.mjs', 'release'], {
  stdio: 'inherit',
  env: process.env
})

process.exit(rename.status ?? 1)
