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
  RecurringTemplateListQuery
} from './types'

export interface OpenFakturaApi {
  settings: {
    get: () => Promise<AppSettings>
    update: (settings: AppSettings) => Promise<AppSettings>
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
  dashboard: {
    stats: () => Promise<DashboardStats>
  }
  backup: {
    export: () => Promise<BackupResult>
    import: () => Promise<BackupResult>
  }
}
