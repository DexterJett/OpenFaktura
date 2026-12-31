import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { app } from 'electron'
import { isDeveloperIdApplicationSignature } from '../shared/macSignature'

const execFileAsync = promisify(execFile)

function macAppBundlePath(): string {
  return app.getPath('exe').replace(/\/Contents\/MacOS\/[^/]+$/, '')
}

export async function canMacAutoInstallUpdates(): Promise<boolean> {
  if (process.platform !== 'darwin' || !app.isPackaged) {
    return process.platform !== 'darwin'
  }

  try {
    const { stdout, stderr } = await execFileAsync('codesign', ['-dv', '--verbose=2', macAppBundlePath()])
    return isDeveloperIdApplicationSignature(`${stdout}\n${stderr}`)
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string }
    return isDeveloperIdApplicationSignature(`${err.stdout ?? ''}\n${err.stderr ?? ''}`)
  }
}
