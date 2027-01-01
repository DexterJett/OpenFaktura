import type {
  AppSettings,
  BackupResult,
  CatalogItem,
  CatalogItemInput,
  CatalogItemType,
  Customer,
  CustomerInput,
  DashboardStats,
  DunningCandidate,
  DunningLevel,
  DunningNotice,
  DunningNoticeInput,
  Invoice,
  InvoiceInput,
  InvoiceListQuery,
  Order,
  OrderInput,
  OrderListQuery,
  PdfExportResult,
  QrBillReadiness,
  Quote,
  QuoteInput,
  QuoteListQuery,
  RecurringGenerateResult,
  RecurringTemplate,
  RecurringTemplateInput,
  RecurringTemplateListQuery,
  TimeBillingInput,
  TimeEntry,
  TimeEntryInput,
  TimeEntryListQuery,
  WorkReport,
  WorkReportInput,
  WorkReportListQuery,
  Expense,
  ExpenseInput,
  ExpenseListQuery,
  ExpenseReceiptAttachInput,
  ExpenseTotals,
  RevenueOverview,
  RevenuePeriodQuery
} from './types'
import type { UpdateState } from './updates'

export type ImportHistoryStatus = 'success' | 'skipped' | 'error'

export interface ImportHistoryEntry {
  id: string
  fileName: string
  importedAt: string
  status: ImportHistoryStatus
  createdCount: number
  skippedCount: number
  invoiceIds: number[]
  invoiceNumbers: string[]
  message: string
}

export interface ImportFolderResult {
  fileName: string
  status: ImportHistoryStatus
  createdCount: number
  skippedCount: number
  invoiceIds: number[]
  invoiceNumbers: string[]
  message: string
}

export interface ImportState {
  enabled: boolean
  folderPath: string
  history: ImportHistoryEntry[]
}

export interface OpenFakturaApi {
  settings: {
    get: () => Promise<AppSettings>
    update: (settings: AppSettings) => Promise<AppSettings>
  }
  locale: {
    getSystem: () => Promise<string>
  }
  customers: {
    list: (query?: string) => Promise<Customer[]>
    get: (id: number) => Promise<Customer | null>
    create: (input: CustomerInput) => Promise<Customer>
    update: (id: number, input: CustomerInput) => Promise<Customer>
    delete: (id: number) => Promise<boolean>
  }
  catalog: {
    list: (query?: string, itemType?: CatalogItemType | '') => Promise<CatalogItem[]>
    get: (id: number) => Promise<CatalogItem | null>
    create: (input: CatalogItemInput) => Promise<CatalogItem>
    update: (id: number, input: CatalogItemInput) => Promise<CatalogItem>
    delete: (id: number) => Promise<boolean>
  }
  orders: {
    list: (query?: OrderListQuery) => Promise<Order[]>
    get: (id: number) => Promise<Order | null>
    create: (input: OrderInput) => Promise<Order>
    update: (id: number, input: OrderInput) => Promise<Order>
    delete: (id: number) => Promise<boolean>
    convertToInvoice: (id: number) => Promise<Invoice>
    createPartialInvoice: (id: number) => Promise<Invoice>
  }
  invoices: {
    list: (query?: InvoiceListQuery) => Promise<Invoice[]>
    get: (id: number) => Promise<Invoice | null>
    create: (input: InvoiceInput) => Promise<Invoice>
    update: (id: number, input: InvoiceInput) => Promise<Invoice>
    delete: (id: number) => Promise<boolean>
    markOpen: (id: number) => Promise<Invoice>
    markPaid: (id: number, paidDate?: string) => Promise<Invoice>
    cancel: (id: number) => Promise<Invoice>
    createCreditNote: (id: number) => Promise<Invoice>
    exportPdf: (id: number) => Promise<PdfExportResult>
    qrBillStatus: () => Promise<QrBillReadiness>
  }
  quotes: {
    list: (query?: QuoteListQuery) => Promise<Quote[]>
    get: (id: number) => Promise<Quote | null>
    create: (input: QuoteInput) => Promise<Quote>
    update: (id: number, input: QuoteInput) => Promise<Quote>
    delete: (id: number) => Promise<boolean>
    convertToOrder: (id: number) => Promise<Order>
    convertToInvoice: (id: number) => Promise<Invoice>
    exportPdf: (id: number) => Promise<PdfExportResult>
  }
  recurring: {
    list: (query?: RecurringTemplateListQuery) => Promise<RecurringTemplate[]>
    get: (id: number) => Promise<RecurringTemplate | null>
    create: (input: RecurringTemplateInput) => Promise<RecurringTemplate>
    update: (id: number, input: RecurringTemplateInput) => Promise<RecurringTemplate>
    delete: (id: number) => Promise<boolean>
    setActive: (id: number, active: boolean) => Promise<RecurringTemplate>
    generateOne: (id: number) => Promise<Invoice>
    generateDue: () => Promise<RecurringGenerateResult>
    dueCount: () => Promise<number>
  }
  dunning: {
    candidates: () => Promise<DunningCandidate[]>
    history: (invoiceId?: number) => Promise<DunningNotice[]>
    preview: (invoiceId: number) => Promise<{ level: DunningLevel; feeAmount: number; dueDate: string }>
    create: (input: DunningNoticeInput) => Promise<DunningNotice>
    exportPdf: (noticeId: number) => Promise<PdfExportResult>
  }
  timeEntries: {
    list: (query?: TimeEntryListQuery) => Promise<TimeEntry[]>
    get: (id: number) => Promise<TimeEntry | null>
    create: (input: TimeEntryInput) => Promise<TimeEntry>
    update: (id: number, input: TimeEntryInput) => Promise<TimeEntry>
    delete: (id: number) => Promise<boolean>
    bill: (input: TimeBillingInput) => Promise<Invoice>
  }
  workReports: {
    list: (query?: WorkReportListQuery) => Promise<WorkReport[]>
    get: (id: number) => Promise<WorkReport | null>
    create: (input: WorkReportInput) => Promise<WorkReport>
    update: (id: number, input: WorkReportInput) => Promise<WorkReport>
    delete: (id: number) => Promise<boolean>
    importOrderItems: (orderId: number) => Promise<WorkReportInput['items']>
    importTimeEntries: (orderId: number | null, customerId: number) => Promise<WorkReportInput['items']>
    exportPdf: (id: number) => Promise<PdfExportResult>
  }
  expenses: {
    list: (query?: ExpenseListQuery) => Promise<Expense[]>
    get: (id: number) => Promise<Expense | null>
    create: (input: ExpenseInput) => Promise<Expense>
    update: (id: number, input: ExpenseInput) => Promise<Expense>
    delete: (id: number) => Promise<boolean>
    totals: (query?: ExpenseListQuery) => Promise<ExpenseTotals>
    attachReceipt: (id: number, input: ExpenseReceiptAttachInput) => Promise<Expense>
    pickReceipt: (id: number) => Promise<Expense | null>
    openReceipt: (id: number) => Promise<boolean>
    exportCsv: (query?: ExpenseListQuery) => Promise<PdfExportResult>
  }
  revenue: {
    overview: (query: RevenuePeriodQuery) => Promise<RevenueOverview>
    exportCsv: (query: RevenuePeriodQuery) => Promise<PdfExportResult>
  }
  dashboard: {
    stats: () => Promise<DashboardStats>
  }
  backup: {
    export: () => Promise<BackupResult>
    import: () => Promise<BackupResult>
  }
  updates: {
    getState: () => Promise<UpdateState>
    check: () => Promise<UpdateState>
    download: () => Promise<UpdateState>
    install: () => Promise<UpdateState>
    onState: (listener: (state: UpdateState) => void) => () => void
  }
  invoiceImport: {
    getState: () => Promise<ImportState>
    setEnabled: (enabled: boolean) => Promise<ImportState>
    openFolder: () => Promise<boolean>
    saveSample: (format: 'json' | 'csv') => Promise<{ canceled: boolean; filePath?: string }>
    onProcessed: (listener: (results: ImportFolderResult[]) => void) => () => void
  }
}
