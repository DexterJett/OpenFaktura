import { readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { app, dialog, ipcMain, shell, type BrowserWindow } from 'electron'
import { IpcChannels } from '../shared/ipc'
import { getQrBillReadiness } from '../shared/domain/qrBill'
import type {
  AppSettings,
  CatalogItemInput,
  CatalogItemType,
  CustomerInput,
  DunningNoticeInput,
  ExpenseInput,
  ExpenseListQuery,
  ExpenseReceiptAttachInput,
  InvoiceInput,
  InvoiceListQuery,
  OrderInput,
  OrderListQuery,
  QuoteInput,
  QuoteListQuery,
  RecurringTemplateInput,
  RecurringTemplateListQuery,
  RevenuePeriodQuery,
  TimeBillingInput,
  TimeEntryInput,
  TimeEntryListQuery,
  WorkReportInput,
  WorkReportListQuery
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
import { applyUiLocale } from './locale'
import { t } from '../shared/i18n'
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
import { defaultWorkReportPdfName, generateWorkReportPdf } from './pdf/workReportPdf'
import {
  attachExpenseReceipt,
  createExpense,
  deleteExpense,
  expenseTotals,
  exportExpensesCsv,
  getExpense,
  listExpenses,
  resolveExpenseReceiptPath,
  updateExpense
} from './db/expensesRepo'
import {
  createTimeEntry,
  deleteTimeEntry,
  getTimeEntry,
  listTimeEntries,
  updateTimeEntry
} from './db/timeEntriesRepo'
import {
  createWorkReport,
  deleteWorkReport,
  getWorkReport,
  listWorkReports,
  updateWorkReport
} from './db/workReportsRepo'
import { billTimeEntries } from './timeBilling'
import { exportRevenueCsv, getRevenueOverview } from './revenue'
import {
  importWorkReportItemsFromOrder,
  importWorkReportItemsFromTimeEntries
} from './workReportImport'
import { fail } from '../shared/i18n/fail'
import { sampleInvoiceImportCsv, sampleInvoiceImportJson } from '../shared/domain/invoiceImport'
import type { InvoiceImportController } from './invoiceImportFolder'
import { ensureImportFolders } from './invoiceImportFolder'

function resolveSaveDefaultPath(defaultPath: string): string {
  return isAbsolute(defaultPath) ? defaultPath : join(app.getPath('documents'), defaultPath)
}

async function savePdf(
  getWindow: () => BrowserWindow | null,
  title: string,
  defaultPath: string,
  pdf: Buffer
): Promise<{ canceled: boolean; filePath?: string }> {
  const window = getWindow()
  const resolvedDefaultPath = resolveSaveDefaultPath(defaultPath)
  const result = window
    ? await dialog.showSaveDialog(window, {
        title,
        defaultPath: resolvedDefaultPath,
        filters: [{ name: t('dialogs.pdf'), extensions: ['pdf'] }]
      })
    : await dialog.showSaveDialog({
        title,
        defaultPath: resolvedDefaultPath,
        filters: [{ name: t('dialogs.pdf'), extensions: ['pdf'] }]
      })

  if (result.canceled || !result.filePath) {
    return { canceled: true }
  }
  writeFileSync(result.filePath, pdf)
  return { canceled: false, filePath: result.filePath }
}

async function saveTextFile(
  getWindow: () => BrowserWindow | null,
  title: string,
  defaultPath: string,
  contents: string
): Promise<{ canceled: boolean; filePath?: string }> {
  const window = getWindow()
  const resolvedDefaultPath = resolveSaveDefaultPath(defaultPath)
  const result = window
    ? await dialog.showSaveDialog(window, {
        title,
        defaultPath: resolvedDefaultPath,
        filters: [{ name: t('dialogs.csv'), extensions: ['csv'] }]
      })
    : await dialog.showSaveDialog({
        title,
        defaultPath: resolvedDefaultPath,
        filters: [{ name: t('dialogs.csv'), extensions: ['csv'] }]
      })

  if (result.canceled || !result.filePath) {
    return { canceled: true }
  }
  writeFileSync(result.filePath, contents, 'utf8')
  return { canceled: false, filePath: result.filePath }
}

export function registerIpcHandlers(
  db: AppDatabase,
  getWindow: () => BrowserWindow | null,
  appVersion: string,
  userDataPath: string,
  importController: InvoiceImportController
): void {
  const receiptsDir = join(userDataPath, 'receipts')
  const importState = () => ({
    enabled: getSettings(db).importEnabled,
    folderPath: importController.getImportDir(),
    history: importController.getHistory()
  })
  ipcMain.handle(IpcChannels.settingsGet, () => getSettings(db))
  ipcMain.handle(IpcChannels.settingsUpdate, (_event, settings: AppSettings) => {
    const saved = saveSettings(db, settings)
    applyUiLocale(saved)
    importController.setEnabled(saved.importEnabled)
    return saved
  })
  ipcMain.handle(IpcChannels.localeGetSystem, () => app.getLocale())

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
      fail('errors.invoiceNotFound')
    }
    const pdf = await generateInvoicePdf(invoice, getSettings(db))
    return savePdf(getWindow, t('dialogs.saveInvoicePdf'), defaultInvoicePdfName(invoice), pdf)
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
      fail('errors.quoteNotFound')
    }
    const pdf = await generateQuotePdf(quote, getSettings(db))
    return savePdf(getWindow, t('dialogs.saveQuotePdf'), defaultQuotePdfName(quote), pdf)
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
      fail('errors.dunningNotFound')
    }
    const invoice = getInvoice(db, notice.invoiceId)
    if (!invoice) {
      fail('errors.invoiceNotFound')
    }
    const pdf = await generateDunningPdf(notice, invoice, getSettings(db))
    return savePdf(getWindow, t('dialogs.saveDunningPdf'), defaultDunningPdfName(notice, invoice), pdf)
  })

  ipcMain.handle(IpcChannels.timeEntriesList, (_event, query?: TimeEntryListQuery) =>
    listTimeEntries(db, query ?? {})
  )
  ipcMain.handle(IpcChannels.timeEntriesGet, (_event, id: number) => getTimeEntry(db, id) ?? null)
  ipcMain.handle(IpcChannels.timeEntriesCreate, (_event, input: TimeEntryInput) => createTimeEntry(db, input))
  ipcMain.handle(IpcChannels.timeEntriesUpdate, (_event, id: number, input: TimeEntryInput) =>
    updateTimeEntry(db, id, input)
  )
  ipcMain.handle(IpcChannels.timeEntriesDelete, (_event, id: number) => {
    deleteTimeEntry(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.timeEntriesBill, (_event, input: TimeBillingInput) => billTimeEntries(db, input))

  ipcMain.handle(IpcChannels.workReportsList, (_event, query?: WorkReportListQuery) =>
    listWorkReports(db, query ?? {})
  )
  ipcMain.handle(IpcChannels.workReportsGet, (_event, id: number) => getWorkReport(db, id) ?? null)
  ipcMain.handle(IpcChannels.workReportsCreate, (_event, input: WorkReportInput) => createWorkReport(db, input))
  ipcMain.handle(IpcChannels.workReportsUpdate, (_event, id: number, input: WorkReportInput) =>
    updateWorkReport(db, id, input)
  )
  ipcMain.handle(IpcChannels.workReportsDelete, (_event, id: number) => {
    deleteWorkReport(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.workReportsImportOrderItems, (_event, orderId: number) =>
    importWorkReportItemsFromOrder(db, orderId)
  )
  ipcMain.handle(
    IpcChannels.workReportsImportTimeEntries,
    (_event, orderId: number | null, customerId: number) =>
      importWorkReportItemsFromTimeEntries(db, customerId, orderId)
  )
  ipcMain.handle(IpcChannels.workReportsExportPdf, async (_event, id: number) => {
    const report = getWorkReport(db, id)
    if (!report) {
      fail('errors.workReportNotFound')
    }
    const pdf = await generateWorkReportPdf(report, getSettings(db))
    return savePdf(getWindow, t('dialogs.saveWorkReportPdf'), defaultWorkReportPdfName(report), pdf)
  })

  ipcMain.handle(IpcChannels.expensesList, (_event, query?: ExpenseListQuery) => listExpenses(db, query ?? {}))
  ipcMain.handle(IpcChannels.expensesGet, (_event, id: number) => getExpense(db, id) ?? null)
  ipcMain.handle(IpcChannels.expensesCreate, (_event, input: ExpenseInput) => createExpense(db, input))
  ipcMain.handle(IpcChannels.expensesUpdate, (_event, id: number, input: ExpenseInput) =>
    updateExpense(db, id, input)
  )
  ipcMain.handle(IpcChannels.expensesDelete, (_event, id: number) => {
    deleteExpense(db, id)
    return true
  })
  ipcMain.handle(IpcChannels.expensesTotals, (_event, query?: ExpenseListQuery) =>
    expenseTotals(db, query ?? {})
  )
  ipcMain.handle(IpcChannels.expensesAttachReceipt, (_event, id: number, input: ExpenseReceiptAttachInput) =>
    attachExpenseReceipt(db, id, input, receiptsDir)
  )
  ipcMain.handle(IpcChannels.expensesPickReceipt, async (_event, id: number) => {
    const window = getWindow()
    const result = window
      ? await dialog.showOpenDialog(window, {
          title: t('dialogs.pickReceipt'),
          properties: ['openFile'],
          filters: [{ name: t('dialogs.receipts'), extensions: ['pdf', 'png', 'jpg', 'jpeg'] }]
        })
      : await dialog.showOpenDialog({
          title: t('dialogs.pickReceipt'),
          properties: ['openFile'],
          filters: [{ name: t('dialogs.receipts'), extensions: ['pdf', 'png', 'jpg', 'jpeg'] }]
        })
    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    const filePath = result.filePaths[0]
    const dataBase64 = readFileSync(filePath).toString('base64')
    const filename = filePath.split(/[/\\]/).pop() || 'beleg'
    return attachExpenseReceipt(db, id, { filename, dataBase64 }, receiptsDir)
  })
  ipcMain.handle(IpcChannels.expensesOpenReceipt, async (_event, id: number) => {
    const expense = getExpense(db, id)
    if (!expense) {
      fail('errors.expenseNotFound')
    }
    const receiptPath = resolveExpenseReceiptPath(expense, receiptsDir)
    const error = await shell.openPath(receiptPath)
    if (error) {
      throw new Error(error)
    }
    return true
  })
  ipcMain.handle(IpcChannels.expensesExportCsv, async (_event, query?: ExpenseListQuery) => {
    const csv = exportExpensesCsv(db, query ?? {})
    return saveTextFile(
      getWindow,
      t('dialogs.saveExpensesCsv'),
      `ausgaben-${new Date().toISOString().slice(0, 10)}.csv`,
      csv
    )
  })

  ipcMain.handle(IpcChannels.revenueOverview, (_event, query: RevenuePeriodQuery) =>
    getRevenueOverview(db, query)
  )
  ipcMain.handle(IpcChannels.revenueExportCsv, async (_event, query: RevenuePeriodQuery) => {
    const csv = exportRevenueCsv(db, query)
    return saveTextFile(
      getWindow,
      t('dialogs.saveRevenueCsv'),
      `einnahmen-${new Date().toISOString().slice(0, 10)}.csv`,
      csv
    )
  })

  ipcMain.handle(IpcChannels.dashboardStats, () => getDashboardStats(db))

  ipcMain.handle(IpcChannels.backupExport, async () => {
    const window = getWindow()
    const result = window
      ? await dialog.showSaveDialog(window, {
          title: t('dialogs.exportBackup'),
          defaultPath: resolveSaveDefaultPath(`openfaktura-backup-${new Date().toISOString().slice(0, 10)}.json`),
          filters: [{ name: t('dialogs.json'), extensions: ['json'] }]
        })
      : await dialog.showSaveDialog({
          title: t('dialogs.exportBackup'),
          defaultPath: resolveSaveDefaultPath(`openfaktura-backup-${new Date().toISOString().slice(0, 10)}.json`),
          filters: [{ name: t('dialogs.json'), extensions: ['json'] }]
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
          title: t('dialogs.importBackup'),
          properties: ['openFile'],
          filters: [{ name: t('dialogs.json'), extensions: ['json'] }]
        })
      : await dialog.showOpenDialog({
          title: t('dialogs.importBackup'),
          properties: ['openFile'],
          filters: [{ name: t('dialogs.json'), extensions: ['json'] }]
        })

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true }
    }
    restoreBackupFromFile(db, result.filePaths[0])
    applyUiLocale(getSettings(db))
    importController.setEnabled(getSettings(db).importEnabled)
    return { canceled: false, filePath: result.filePaths[0] }
  })

  ipcMain.handle(IpcChannels.importGetState, () => importState())
  ipcMain.handle(IpcChannels.importSetEnabled, (_event, enabled: boolean) => {
    const current = getSettings(db)
    const saved = saveSettings(db, { ...current, importEnabled: Boolean(enabled) })
    importController.setEnabled(saved.importEnabled)
    return importState()
  })
  ipcMain.handle(IpcChannels.importOpenFolder, async () => {
    const folder = ensureImportFolders(userDataPath)
    const error = await shell.openPath(folder)
    return !error
  })
  ipcMain.handle(IpcChannels.importSaveSample, async (_event, format: 'json' | 'csv') => {
    const isCsv = format === 'csv'
    const window = getWindow()
    const dialogOptions = {
      title: isCsv ? t('dialogs.saveImportSampleCsv') : t('dialogs.saveImportSampleJson'),
      defaultPath: resolveSaveDefaultPath(isCsv ? 'openfaktura-import-beispiel.csv' : 'openfaktura-import-beispiel.json'),
      filters: [{ name: isCsv ? t('dialogs.csv') : t('dialogs.json'), extensions: [isCsv ? 'csv' : 'json'] }]
    }
    const result = window ? await dialog.showSaveDialog(window, dialogOptions) : await dialog.showSaveDialog(dialogOptions)
    if (result.canceled || !result.filePath) {
      return { canceled: true }
    }
    writeFileSync(result.filePath, isCsv ? sampleInvoiceImportCsv() : sampleInvoiceImportJson(), 'utf8')
    return { canceled: false, filePath: result.filePath }
  })
}
