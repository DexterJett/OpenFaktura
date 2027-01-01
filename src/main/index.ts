import { app, BrowserWindow, shell } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { AppDatabase } from './db/database'
import { getSettings } from './db/settingsRepo'
import { registerIpcHandlers } from './ipc'
import { startInvoiceImportController, type InvoiceImportController } from './invoiceImportFolder'
import { applyUiLocale } from './locale'
import { registerUpdateHandlers, startSilentUpdateCheck } from './updates'
import { IpcChannels } from '../shared/ipc'

app.setName('OpenFaktura')

function resolvePreloadPath(): string {
  const candidates = [
    join(__dirname, '../preload/index.mjs'),
    join(__dirname, '../preload/index.js')
  ]
  return candidates.find((candidate) => existsSync(candidate)) ?? candidates[0]
}

function resolveAppIcon(): string | undefined {
  const candidates = [
    join(process.resourcesPath ?? '', 'icon.ico'),
    join(process.resourcesPath ?? '', 'icon.png'),
    join(__dirname, '../../build/icon.ico'),
    join(__dirname, '../../build/icon.png'),
    join(__dirname, '../../build/icon.icns')
  ]
  return candidates.find((candidate) => candidate && existsSync(candidate))
}

let mainWindow: BrowserWindow | null = null
let database: AppDatabase | null = null
let importController: InvoiceImportController | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    autoHideMenuBar: process.platform !== 'darwin',
    title: 'OpenFaktura',
    icon: resolveAppIcon(),
    backgroundColor: '#f4f1ea',
    webPreferences: {
      preload: resolvePreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.once('did-finish-load', () => {
    importController?.start()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    void shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(async () => {
  const userDataPath = app.getPath('userData')
  const dbPath = join(userDataPath, 'openfaktura.db')
  database = await AppDatabase.open(dbPath)
  applyUiLocale(getSettings(database))
  importController = startInvoiceImportController({
    db: database,
    userDataPath,
    isEnabled: () => getSettings(database as AppDatabase).importEnabled,
    onProcessed: (results) => {
      mainWindow?.webContents.send(IpcChannels.importProcessed, results)
    }
  })
  registerIpcHandlers(database, () => mainWindow, app.getVersion(), userDataPath, importController)
  await registerUpdateHandlers(() => mainWindow)
  createWindow()
  startSilentUpdateCheck()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  importController?.stop()
  importController = null
  database?.close()
  database = null
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
