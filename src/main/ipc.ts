import { writeFileSync } from 'node:fs'
import { dialog, ipcMain, type BrowserWindow } from 'electron'
import { IpcChannels } from '../shared/ipc'
import { getQrBillReadiness } from '../shared/domain/qrBill'
import type {
  AppSettings,
  CatalogItemInput,
  CatalogItemType,
  CustomerInput,
  DunningNoticeInput,
  InvoiceInput,
  InvoiceListQuery,
  OrderInput,
  OrderListQuery,
  QuoteInput,
  QuoteListQuery,
  RecurringTemplateInput,
  RecurringTemplateListQuery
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
  createDunningNotice,
  getDunningNotice,
  listDunningCandidates,
  listDunningNotices,
  previewNextDunning
} from './db/dunningRepo'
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
import { createQuote, deleteQuote, getQuote, listQuotes, updateQuote } from './db/quotesRepo'
import {
  countDueRecurringTemplates,
  createRecurringTemplate,
  deleteRecurringTemplate,
  getRecurringTemplate,
  listRecurringTemplates,
  setRecurringTemplateActive,
  updateRecurringTemplate
} from './db/recurringRepo'
import { getSettings, saveSettings } from './db/settingsRepo'
import {
  convertOrderToInvoice,
  convertQuoteToInvoice,
  convertQuoteToOrder,
  createCreditNoteFromInvoice,
  createPartialInvoiceFromOrder,
  generateDueRecurringInvoices,
  generateInvoiceFromRecurringTemplate
} from './documents'
import { defaultDunningPdfName, generateDunningPdf } from './pdf/dunningPdf'
import { defaultInvoicePdfName, generateInvoicePdf } from './pdf/invoicePdf'
import { defaultQuotePdfName, generateQuotePdf } from './pdf/quotePdf'

async function savePdf(
  getWindow: () => BrowserWindow | null,
  title: string,
  defaultPath: string,
  pdf: Buffer
): Promise<{ canceled: boolean; filePath?: string }> {
  const window = getWindow()
  const result = window
    ? await dialog.showSaveDialog(window, {
        title,
        defaultPath,
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      })
    : await dialog.showSaveDialog({
        title,
        defaultPath,
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      })

  if (result.canceled || !result.filePath) {
    return { canceled: true }
  }
  writeFileSync(result.filePath, pdf)
  return { canceled: false, filePath: result.filePath }
}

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
    const pdf = await generateInvoicePdf(invoice, getSettings(db))
    return savePdf(getWindow, 'Rechnung als PDF speichern', defaultInvoicePdfName(invoice), pdf)
  })

  ipcMain.handle(IpcChannels.quotesList, (_event, query?: QuoteListQuery) => listQuotes(db, query ?? {}))
  ipcMain.handle(IpcChannels.quotesGet, (_event, id: number) => getQuote(db, id) ?? null)
  ipcMain.handle(IpcChannels.quotesCreate, (_event, input: QuoteInput) => createQuote(db, input))
  ipcMain.handle(IpcChannels.quotesUpdate, (_event, id: number, input: QuoteInput) =>
    updateQuote(db, id, input)
  )
  ipcMain.handle(IpcChannels.quotesDelete, (_event, id: number) => {
    deleteQuote(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.quotesConvertToOrder, (_event, id: number) => convertQuoteToOrder(db, id))
  ipcMain.handle(IpcChannels.quotesConvertToInvoice, (_event, id: number) => convertQuoteToInvoice(db, id))
  ipcMain.handle(IpcChannels.quotesExportPdf, async (_event, id: number) => {
    const quote = getQuote(db, id)
    if (!quote) {
      throw new Error('Angebot wurde nicht gefunden.')
    }
    const pdf = await generateQuotePdf(quote, getSettings(db))
    return savePdf(getWindow, 'Angebot als PDF speichern', defaultQuotePdfName(quote), pdf)
  })

  ipcMain.handle(IpcChannels.recurringList, (_event, query?: RecurringTemplateListQuery) =>
    listRecurringTemplates(db, query ?? {})
  )
  ipcMain.handle(IpcChannels.recurringGet, (_event, id: number) => getRecurringTemplate(db, id) ?? null)
  ipcMain.handle(IpcChannels.recurringCreate, (_event, input: RecurringTemplateInput) =>
    createRecurringTemplate(db, input)
  )
  ipcMain.handle(IpcChannels.recurringUpdate, (_event, id: number, input: RecurringTemplateInput) =>
    updateRecurringTemplate(db, id, input)
  )
  ipcMain.handle(IpcChannels.recurringDelete, (_event, id: number) => {
    deleteRecurringTemplate(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.recurringSetActive, (_event, id: number, active: boolean) =>
    setRecurringTemplateActive(db, id, active)
  )
  ipcMain.handle(IpcChannels.recurringGenerateOne, (_event, id: number) =>
    generateInvoiceFromRecurringTemplate(db, id)
  )
  ipcMain.handle(IpcChannels.recurringGenerateDue, () => generateDueRecurringInvoices(db))
  ipcMain.handle(IpcChannels.recurringDueCount, () => countDueRecurringTemplates(db))

  ipcMain.handle(IpcChannels.dunningCandidates, () => listDunningCandidates(db))
  ipcMain.handle(IpcChannels.dunningHistory, (_event, invoiceId?: number) => listDunningNotices(db, invoiceId))
  ipcMain.handle(IpcChannels.dunningPreview, (_event, invoiceId: number) => previewNextDunning(db, invoiceId))
  ipcMain.handle(IpcChannels.dunningCreate, (_event, input: DunningNoticeInput) => createDunningNotice(db, input))
  ipcMain.handle(IpcChannels.dunningExportPdf, async (_event, noticeId: number) => {
    const notice = getDunningNotice(db, noticeId)
    if (!notice) {
      throw new Error('Mahnung wurde nicht gefunden.')
    }
    const invoice = getInvoice(db, notice.invoiceId)
    if (!invoice) {
      throw new Error('Rechnung wurde nicht gefunden.')
    }
    const pdf = await generateDunningPdf(notice, invoice, getSettings(db))
    return savePdf(getWindow, 'Mahnung als PDF speichern', defaultDunningPdfName(notice, invoice), pdf)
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
