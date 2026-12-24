import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { IpcChannels } from '../shared/ipc'
import type { AppSettings, CatalogItemInput, CatalogItemType, CustomerInput } from '../shared/types'
import { exportBackupToFile, restoreBackupFromFile } from './backup'
import { getDashboardStats } from './dashboard'
import {
  createCatalogItem,
  deleteCatalogItem,
  getCatalogItem,
  listCatalogItems,
  updateCatalogItem
} from './db/catalogRepo'
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer
} from './db/customersRepo'
import type { AppDatabase } from './db/database'
import { getSettings, saveSettings } from './db/settingsRepo'

export function registerIpcHandlers(db: AppDatabase, getWindow: () => BrowserWindow | null, appVersion: string): void {
  ipcMain.handle(IpcChannels.settingsGet, () => getSettings(db))
  ipcMain.handle(IpcChannels.settingsUpdate, (_event, settings: AppSettings) => saveSettings(db, settings))

  ipcMain.handle(IpcChannels.customersList, (_event, query?: string) => listCustomers(db, query ?? ''))
  ipcMain.handle(IpcChannels.customersGet, (_event, id: number) => getCustomer(db, id) ?? null)
  ipcMain.handle(IpcChannels.customersCreate, (_event, input: CustomerInput) => createCustomer(db, input))
  ipcMain.handle(IpcChannels.customersUpdate, (_event, id: number, input: CustomerInput) =>
    updateCustomer(db, id, input)
  )
  ipcMain.handle(IpcChannels.customersDelete, (_event, id: number) => {
    deleteCustomer(db, id)
    return true
  })

  ipcMain.handle(IpcChannels.catalogList, (_event, query?: string, itemType?: CatalogItemType | '') =>
    listCatalogItems(db, query ?? '', itemType ?? '')
  )
  ipcMain.handle(IpcChannels.catalogGet, (_event, id: number) => getCatalogItem(db, id) ?? null)
  ipcMain.handle(IpcChannels.catalogCreate, (_event, input: CatalogItemInput) => createCatalogItem(db, input))
  ipcMain.handle(IpcChannels.catalogUpdate, (_event, id: number, input: CatalogItemInput) =>
    updateCatalogItem(db, id, input)
  )
  ipcMain.handle(IpcChannels.catalogDelete, (_event, id: number) => {
    deleteCatalogItem(db, id)
    return true
  })

  ipcMain.handle(IpcChannels.dashboardStats, () => getDashboardStats(db))

  ipcMain.handle(IpcChannels.backupExport, async () => {
    const window = getWindow()
    const result = window
      ? await dialog.showSaveDialog(window, {
          title: 'OpenFaktura Backup exportieren',
          defaultPath: `openfaktura-backup-${new Date().toISOString().slice(0, 10)}.json`,
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })
      : await dialog.showSaveDialog({
          title: 'OpenFaktura Backup exportieren',
          defaultPath: `openfaktura-backup-${new Date().toISOString().slice(0, 10)}.json`,
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })

    if (result.canceled || !result.filePath) {
      return { canceled: true }
    }
    exportBackupToFile(db, result.filePath, appVersion)
    return { canceled: false, filePath: result.filePath }
  })

  ipcMain.handle(IpcChannels.backupImport, async () => {
    const window = getWindow()
    const result = window
      ? await dialog.showOpenDialog(window, {
          title: 'OpenFaktura Backup wiederherstellen',
          properties: ['openFile'],
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })
      : await dialog.showOpenDialog({
          title: 'OpenFaktura Backup wiederherstellen',
          properties: ['openFile'],
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true }
    }
    restoreBackupFromFile(db, result.filePaths[0])
    return { canceled: false, filePath: result.filePaths[0] }
  })
}
