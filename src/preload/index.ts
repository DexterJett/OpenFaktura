import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannels } from '../shared/ipc'
import type { OpenFakturaApi } from '../shared/api'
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
  RecurringTemplateListQuery,
  TimeBillingInput,
  TimeEntryInput,
  TimeEntryListQuery,
  WorkReportInput,
  WorkReportListQuery,
  ExpenseInput,
  ExpenseListQuery,
  ExpenseReceiptAttachInput,
  RevenuePeriodQuery
} from '../shared/types'

const api: OpenFakturaApi = {
  settings: {
    get: () => ipcRenderer.invoke(IpcChannels.settingsGet),
    update: (settings: AppSettings) => ipcRenderer.invoke(IpcChannels.settingsUpdate, settings)
  },
  locale: {
    getSystem: () => ipcRenderer.invoke(IpcChannels.localeGetSystem)
  },
  customers: {
    list: (query?: string) => ipcRenderer.invoke(IpcChannels.customersList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.customersGet, id),
    create: (input: CustomerInput) => ipcRenderer.invoke(IpcChannels.customersCreate, input),
    update: (id: number, input: CustomerInput) =>
      ipcRenderer.invoke(IpcChannels.customersUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.customersDelete, id)
  },
  catalog: {
    list: (query?: string, itemType?: CatalogItemType | '') =>
      ipcRenderer.invoke(IpcChannels.catalogList, query, itemType),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.catalogGet, id),
    create: (input: CatalogItemInput) => ipcRenderer.invoke(IpcChannels.catalogCreate, input),
    update: (id: number, input: CatalogItemInput) =>
      ipcRenderer.invoke(IpcChannels.catalogUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.catalogDelete, id)
  },
  orders: {
    list: (query?: OrderListQuery) => ipcRenderer.invoke(IpcChannels.ordersList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.ordersGet, id),
    create: (input: OrderInput) => ipcRenderer.invoke(IpcChannels.ordersCreate, input),
    update: (id: number, input: OrderInput) => ipcRenderer.invoke(IpcChannels.ordersUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.ordersDelete, id),
    convertToInvoice: (id: number) => ipcRenderer.invoke(IpcChannels.ordersConvertToInvoice, id),
    createPartialInvoice: (id: number) => ipcRenderer.invoke(IpcChannels.ordersCreatePartialInvoice, id)
  },
  invoices: {
    list: (query?: InvoiceListQuery) => ipcRenderer.invoke(IpcChannels.invoicesList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesGet, id),
    create: (input: InvoiceInput) => ipcRenderer.invoke(IpcChannels.invoicesCreate, input),
    update: (id: number, input: InvoiceInput) =>
      ipcRenderer.invoke(IpcChannels.invoicesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesDelete, id),
    markOpen: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesMarkOpen, id),
    markPaid: (id: number, paidDate?: string) =>
      ipcRenderer.invoke(IpcChannels.invoicesMarkPaid, id, paidDate),
    cancel: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesCancel, id),
    createCreditNote: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesCreateCreditNote, id),
    exportPdf: (id: number) => ipcRenderer.invoke(IpcChannels.invoicesExportPdf, id),
    qrBillStatus: () => ipcRenderer.invoke(IpcChannels.invoicesQrBillStatus)
  },
  quotes: {
    list: (query?: QuoteListQuery) => ipcRenderer.invoke(IpcChannels.quotesList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.quotesGet, id),
    create: (input: QuoteInput) => ipcRenderer.invoke(IpcChannels.quotesCreate, input),
    update: (id: number, input: QuoteInput) => ipcRenderer.invoke(IpcChannels.quotesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.quotesDelete, id),
    convertToOrder: (id: number) => ipcRenderer.invoke(IpcChannels.quotesConvertToOrder, id),
    convertToInvoice: (id: number) => ipcRenderer.invoke(IpcChannels.quotesConvertToInvoice, id),
    exportPdf: (id: number) => ipcRenderer.invoke(IpcChannels.quotesExportPdf, id)
  },
  recurring: {
    list: (query?: RecurringTemplateListQuery) => ipcRenderer.invoke(IpcChannels.recurringList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.recurringGet, id),
    create: (input: RecurringTemplateInput) => ipcRenderer.invoke(IpcChannels.recurringCreate, input),
    update: (id: number, input: RecurringTemplateInput) =>
      ipcRenderer.invoke(IpcChannels.recurringUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.recurringDelete, id),
    setActive: (id: number, active: boolean) => ipcRenderer.invoke(IpcChannels.recurringSetActive, id, active),
    generateOne: (id: number) => ipcRenderer.invoke(IpcChannels.recurringGenerateOne, id),
    generateDue: () => ipcRenderer.invoke(IpcChannels.recurringGenerateDue),
    dueCount: () => ipcRenderer.invoke(IpcChannels.recurringDueCount)
  },
  dunning: {
    candidates: () => ipcRenderer.invoke(IpcChannels.dunningCandidates),
    history: (invoiceId?: number) => ipcRenderer.invoke(IpcChannels.dunningHistory, invoiceId),
    preview: (invoiceId: number) => ipcRenderer.invoke(IpcChannels.dunningPreview, invoiceId),
    create: (input: DunningNoticeInput) => ipcRenderer.invoke(IpcChannels.dunningCreate, input),
    exportPdf: (noticeId: number) => ipcRenderer.invoke(IpcChannels.dunningExportPdf, noticeId)
  },
  timeEntries: {
    list: (query?: TimeEntryListQuery) => ipcRenderer.invoke(IpcChannels.timeEntriesList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.timeEntriesGet, id),
    create: (input: TimeEntryInput) => ipcRenderer.invoke(IpcChannels.timeEntriesCreate, input),
    update: (id: number, input: TimeEntryInput) => ipcRenderer.invoke(IpcChannels.timeEntriesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.timeEntriesDelete, id),
    bill: (input: TimeBillingInput) => ipcRenderer.invoke(IpcChannels.timeEntriesBill, input)
  },
  workReports: {
    list: (query?: WorkReportListQuery) => ipcRenderer.invoke(IpcChannels.workReportsList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.workReportsGet, id),
    create: (input: WorkReportInput) => ipcRenderer.invoke(IpcChannels.workReportsCreate, input),
    update: (id: number, input: WorkReportInput) =>
      ipcRenderer.invoke(IpcChannels.workReportsUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.workReportsDelete, id),
    importOrderItems: (orderId: number) => ipcRenderer.invoke(IpcChannels.workReportsImportOrderItems, orderId),
    importTimeEntries: (orderId: number | null, customerId: number) =>
      ipcRenderer.invoke(IpcChannels.workReportsImportTimeEntries, orderId, customerId),
    exportPdf: (id: number) => ipcRenderer.invoke(IpcChannels.workReportsExportPdf, id)
  },
  expenses: {
    list: (query?: ExpenseListQuery) => ipcRenderer.invoke(IpcChannels.expensesList, query),
    get: (id: number) => ipcRenderer.invoke(IpcChannels.expensesGet, id),
    create: (input: ExpenseInput) => ipcRenderer.invoke(IpcChannels.expensesCreate, input),
    update: (id: number, input: ExpenseInput) => ipcRenderer.invoke(IpcChannels.expensesUpdate, id, input),
    delete: (id: number) => ipcRenderer.invoke(IpcChannels.expensesDelete, id),
    totals: (query?: ExpenseListQuery) => ipcRenderer.invoke(IpcChannels.expensesTotals, query),
    attachReceipt: (id: number, input: ExpenseReceiptAttachInput) =>
      ipcRenderer.invoke(IpcChannels.expensesAttachReceipt, id, input),
    pickReceipt: (id: number) => ipcRenderer.invoke(IpcChannels.expensesPickReceipt, id),
    openReceipt: (id: number) => ipcRenderer.invoke(IpcChannels.expensesOpenReceipt, id),
    exportCsv: (query?: ExpenseListQuery) => ipcRenderer.invoke(IpcChannels.expensesExportCsv, query)
  },
  revenue: {
    overview: (query: RevenuePeriodQuery) => ipcRenderer.invoke(IpcChannels.revenueOverview, query),
    exportCsv: (query: RevenuePeriodQuery) => ipcRenderer.invoke(IpcChannels.revenueExportCsv, query)
  },
  dashboard: {
    stats: () => ipcRenderer.invoke(IpcChannels.dashboardStats)
  },
  backup: {
    export: () => ipcRenderer.invoke(IpcChannels.backupExport),
    import: () => ipcRenderer.invoke(IpcChannels.backupImport)
  },
  updates: {
    getState: () => ipcRenderer.invoke(IpcChannels.updatesGetState),
    check: () => ipcRenderer.invoke(IpcChannels.updatesCheck),
    download: () => ipcRenderer.invoke(IpcChannels.updatesDownload),
    install: () => ipcRenderer.invoke(IpcChannels.updatesInstall),
    onState: (listener) => {
      const wrapped = (_event: unknown, state: Parameters<typeof listener>[0]) => listener(state)
      ipcRenderer.on(IpcChannels.updatesState, wrapped)
      return () => {
        ipcRenderer.removeListener(IpcChannels.updatesState, wrapped)
      }
    }
  },
  invoiceImport: {
    getState: () => ipcRenderer.invoke(IpcChannels.importGetState),
    setEnabled: (enabled: boolean) => ipcRenderer.invoke(IpcChannels.importSetEnabled, enabled),
    openFolder: () => ipcRenderer.invoke(IpcChannels.importOpenFolder),
    saveSample: (format: 'json' | 'csv') => ipcRenderer.invoke(IpcChannels.importSaveSample, format),
    onProcessed: (listener) => {
      const wrapped = (_event: unknown, results: Parameters<typeof listener>[0]) => listener(results)
      ipcRenderer.on(IpcChannels.importProcessed, wrapped)
      return () => {
        ipcRenderer.removeListener(IpcChannels.importProcessed, wrapped)
      }
    }
  }
}

contextBridge.exposeInMainWorld('openfaktura', api)
