import type {
  AppSettings,
  BackupResult,
  CatalogItem,
  CatalogItemInput,
  CatalogItemType,
  Customer,
  CustomerInput,
  DashboardStats,
  Invoice,
  InvoiceInput,
  InvoiceListQuery,
  Order,
  OrderInput,
  OrderListQuery,
  PdfExportResult,
  QrBillReadiness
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
  dashboard: {
    stats: () => Promise<DashboardStats>
  }
  backup: {
    export: () => Promise<BackupResult>
    import: () => Promise<BackupResult>
  }
}
