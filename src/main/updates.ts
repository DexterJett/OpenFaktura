import { app, ipcMain, shell, type BrowserWindow } from 'electron'
import electronUpdater from 'electron-updater'
import { IpcChannels } from '../shared/ipc'
import { isMacSignatureError } from '../shared/macSignature'
import {
  createInitialUpdateState,
  GITHUB_RELEASES_URL,
  type UpdateState
} from '../shared/updates'
import { canMacAutoInstallUpdates } from './macSignature'

const { autoUpdater } = electronUpdater

let state: UpdateState = createInitialUpdateState('0.0.0', false)
let getMainWindow: () => BrowserWindow | null = () => null
let checking = false
let downloading = false

function emitState(): void {
  const window = getMainWindow()
  window?.webContents.send(IpcChannels.updatesState, state)
}

function setState(patch: Partial<UpdateState>): void {
  state = { ...state, ...patch }
  emitState()
}

function logUpdateError(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`[updates] ${context}: ${message}`)
}

function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  if (/net::|ENOTFOUND|ECONN|offline|network|getaddrinfo/i.test(raw)) {
    return 'Keine Verbindung zum Update-Server. Bitte Internetverbindung prüfen.'
  }
  if (/404|No published versions|Unable to find latest version|releases/i.test(raw)) {
    return 'Es wurde noch kein veröffentlichtes Update gefunden.'
  }
  return 'Die Update-Prüfung ist fehlgeschlagen.'
}

async function openReleasesPage(): Promise<void> {
  await shell.openExternal(state.releasesUrl || GITHUB_RELEASES_URL)
}

function applyManualMacUpdateHint(version: string | null): void {
  setState({
    status: 'available',
    availableVersion: version,
    progressPercent: null,
    canAutoInstall: false,
    message: version
      ? `Version ${version} ist verfügbar. Bitte die neue Version von der Release-Seite laden.`
      : 'Eine neue Version ist verfügbar. Bitte die neue Version von der Release-Seite laden.'
  })
}

export function getUpdateState(): UpdateState {
  return state
}

export async function checkForUpdates(options: { silent: boolean }): Promise<UpdateState> {
  if (!app.isPackaged) {
    state = createInitialUpdateState(app.getVersion(), false)
    emitState()
    return state
  }

  if (checking || downloading) {
    return state
  }

  checking = true
  setState({
    status: 'checking',
    message: options.silent ? null : 'Es wird nach Updates gesucht…',
    progressPercent: null
  })

  try {
    const result = await autoUpdater.checkForUpdates()
    if (!result?.isUpdateAvailable || !result.updateInfo?.version) {
      setState({
        status: 'not-available',
        availableVersion: null,
        message: options.silent ? null : `OpenFaktura ist aktuell (Version ${state.currentVersion}).`
      })
      return state
    }

    if (!state.canAutoInstall) {
      applyManualMacUpdateHint(result.updateInfo.version)
      return state
    }

    setState({
      status: 'available',
      availableVersion: result.updateInfo.version,
      message: `Version ${result.updateInfo.version} verfügbar`
    })
    return state
  } catch (error) {
    logUpdateError(options.silent ? 'silent check' : 'manual check', error)
    if (!state.canAutoInstall && isMacSignatureError(error)) {
      if (options.silent) {
        setState({
          status: 'idle',
          message: null,
          progressPercent: null
        })
      } else {
        applyManualMacUpdateHint(state.availableVersion)
      }
      return state
    }
    if (options.silent) {
      setState({
        status: 'idle',
        message: null,
        progressPercent: null
      })
    } else {
      setState({
        status: 'error',
        message: friendlyError(error)
      })
    }
    return state
  } finally {
    checking = false
  }
}

export async function downloadUpdate(): Promise<UpdateState> {
  if (!app.isPackaged) {
    return state
  }
  if (!state.canAutoInstall) {
    await openReleasesPage()
    return state
  }
  if (state.status !== 'available' && state.status !== 'downloading') {
    return state
  }
  if (downloading) {
    return state
  }

  downloading = true
  setState({
    status: 'downloading',
    progressPercent: 0,
    message: state.availableVersion ? `Version ${state.availableVersion} wird geladen` : 'Update wird geladen'
  })

  try {
    await autoUpdater.downloadUpdate()
    return state
  } catch (error) {
    logUpdateError('download', error)
    if (isMacSignatureError(error)) {
      applyManualMacUpdateHint(state.availableVersion)
      await openReleasesPage()
      return state
    }
    setState({
      status: 'error',
      message: friendlyError(error),
      progressPercent: null
    })
    return state
  } finally {
    downloading = false
  }
}

export async function installUpdate(): Promise<UpdateState> {
  if (!state.canAutoInstall) {
    await openReleasesPage()
    return state
  }
  if (state.status !== 'downloaded') {
    return state
  }
  autoUpdater.quitAndInstall(false, true)
  return state
}

export async function registerUpdateHandlers(getWindow: () => BrowserWindow | null): Promise<void> {
  getMainWindow = getWindow
  const canAutoInstall = process.platform === 'darwin' ? await canMacAutoInstallUpdates() : true
  state = createInitialUpdateState(app.getVersion(), app.isPackaged, canAutoInstall)

  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.allowPrerelease = false
  autoUpdater.logger = {
    info: (message) => console.info('[updates]', message),
    warn: (message) => console.warn('[updates]', message),
    error: (message) => console.error('[updates]', message),
    debug: (message) => console.debug('[updates]', message)
  }

  autoUpdater.on('download-progress', (progress) => {
    setState({
      status: 'downloading',
      progressPercent: progress.percent,
      message: state.availableVersion
        ? `Version ${state.availableVersion} wird geladen`
        : 'Update wird geladen'
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    setState({
      status: 'downloaded',
      availableVersion: info.version,
      progressPercent: 100,
      message: `Version ${info.version} ist bereit`
    })
  })

  autoUpdater.on('error', (error) => {
    logUpdateError('updater event', error)
  })

  ipcMain.handle(IpcChannels.updatesGetState, () => getUpdateState())
  ipcMain.handle(IpcChannels.updatesCheck, () => checkForUpdates({ silent: false }))
  ipcMain.handle(IpcChannels.updatesDownload, () => downloadUpdate())
  ipcMain.handle(IpcChannels.updatesInstall, () => installUpdate())
}

export function startSilentUpdateCheck(): void {
  if (!app.isPackaged) {
    return
  }
  void checkForUpdates({ silent: true })
}
