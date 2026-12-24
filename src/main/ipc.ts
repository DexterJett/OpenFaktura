import { writeFileSync } from 'node:fs'
import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { IpcChannels } from '../shared/ipc'
import { getQrBillReadiness } from '../shared/domain/qrBill'
import type {
  AppSettings,
  CatalogItemInput,
  CatalogItemType,
  CustomerInput,
  InvoiceInput,
  InvoiceListQuery,
  OrderInput,
  OrderListQuery
} from '../shared/types'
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
import {
  cancelInvoice,
  createInvoice,
  deleteInvoice,
  getInvoice,
  listInvoices,
  markInvoiceOpen,
  markInvoicePaid,
  updateInvoice
} from './db/invoicesRepo'
import { createOrder, deleteOrder, getOrder, listOrders, updateOrder } from './db/ordersRepo'
import { getSettings, saveSettings } from './db/settingsRepo'
import {
  convertOrderToInvoice,
  createCreditNoteFromInvoice,
  createPartialInvoiceFromOrder
} from './documents'
import { defaultInvoicePdfName, generateInvoicePdf } from './pdf/invoicePdf'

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

  ipcMain.handle(IpcChannels.ordersList, (_event, query?: OrderListQuery) => listOrders(db, query ?? {}))
  ipcMain.handle(IpcChannels.ordersGet, (_event, id: number) => getOrder(db, id) ?? null)
  ipcMain.handle(IpcChannels.ordersCreate, (_event, input: OrderInput) => createOrder(db, input))
  ipcMain.handle(IpcChannels.ordersUpdate, (_event, id: number, input: OrderInput) =>
    updateOrder(db, id, input)
  )
  ipcMain.handle(IpcChannels.ordersDelete, (_event, id: number) => {
    deleteOrder(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.ordersConvertToInvoice, (_event, id: number) => convertOrderToInvoice(db, id))
  ipcMain.handle(IpcChannels.ordersCreatePartialInvoice, (_event, id: number) =>
    createPartialInvoiceFromOrder(db, id)
  )

  ipcMain.handle(IpcChannels.invoicesList, (_event, query?: InvoiceListQuery) => listInvoices(db, query ?? {}))
  ipcMain.handle(IpcChannels.invoicesGet, (_event, id: number) => getInvoice(db, id) ?? null)
  ipcMain.handle(IpcChannels.invoicesCreate, (_event, input: InvoiceInput) => createInvoice(db, input))
  ipcMain.handle(IpcChannels.invoicesUpdate, (_event, id: number, input: InvoiceInput) =>
    updateInvoice(db, id, input)
  )
  ipcMain.handle(IpcChannels.invoicesDelete, (_event, id: number) => {
    deleteInvoice(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.invoicesMarkOpen, (_event, id: number) => markInvoiceOpen(db, id))
  ipcMain.handle(IpcChannels.invoicesMarkPaid, (_event, id: number, paidDate?: string) =>
    markInvoicePaid(db, id, paidDate)
  )
  ipcMain.handle(IpcChannels.invoicesCancel, (_event, id: number) => cancelInvoice(db, id))
  ipcMain.handle(IpcChannels.invoicesCreateCreditNote, (_event, id: number) =>
    createCreditNoteFromInvoice(db, id)
  )
  ipcMain.handle(IpcChannels.invoicesQrBillStatus, () => getQrBillReadiness(getSettings(db)))
  ipcMain.handle(IpcChannels.invoicesExportPdf, async (_event, id: number) => {
    const invoice = getInvoice(db, id)
    if (!invoice) {
      throw new Error('Rechnung wurde nicht gefunden.')
    }
    const settings = getSettings(db)
    const pdf = await generateInvoicePdf(invoice, settings)
    const window = getWindow()
    const defaultPath = defaultInvoicePdfName(invoice)
    const result = window
      ? await dialog.showSaveDialog(window, {
          title: 'Rechnung als PDF speichern',
          defaultPath,
          filters: [{ name: 'PDF', extensions: ['pdf'] }]
        })
      : await dialog.showSaveDialog({
          title: 'Rechnung als PDF speichern',
          defaultPath,
          filters: [{ name: 'PDF', extensions: ['pdf'] }]
        })

    if (result.canceled || !result.filePath) {
      return { canceled: true }
    }
    writeFileSync(result.filePath, pdf)
    return { canceled: false, filePath: result.filePath }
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
