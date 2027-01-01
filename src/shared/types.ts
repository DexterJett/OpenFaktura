import type { AppLocale, CustomerDocumentLanguage, UiLanguageSetting } from './i18n/locales'

export type CurrencyCode = 'CHF' | 'EUR'
export type VatMode = 'vat_liable' | 'not_vat_liable'
export type CatalogItemType = 'service' | 'product' | 'text'
export type NumberRangeKey =
  | 'customers'
  | 'quotes'
  | 'orders'
  | 'invoices'
  | 'credit_notes'
  | 'work_reports'

export type OrderStatus = 'draft' | 'in_progress' | 'completed' | 'invoiced' | 'canceled'
export type InvoiceStatus = 'draft' | 'open' | 'paid' | 'overdue' | 'canceled'
export type InvoiceDocumentType = 'invoice' | 'partial_invoice' | 'credit_note'
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired'
export type RecurringInterval = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly'
export type DunningLevel = 1 | 2 | 3
export type TimeBillingStatus = 'unbilled' | 'billed'
export type WorkReportKind = 'work_report' | 'delivery_note'
export type WorkReportStatus = 'draft' | 'completed' | 'signed'
export type ExpenseCategory =
  | 'Reinigungsmittel'
  | 'Material'
  | 'Fahrzeug'
  | 'Büro'
  | 'Versicherung'
  | 'Sonstiges'
export type ExpensePaymentMethod = 'Bar' | 'Bank' | 'Karte' | 'Sonstiges'
export type RevenuePeriodPreset =
  | 'current_month'
  | 'current_quarter'
  | 'current_year'
  | 'last_year'
  | 'custom'

export interface VatRate {
  id: string
  name: string
  rate: number
}

export interface NumberRange {
  prefix: string
  pattern: string
  nextNumber: number
  padding: number
}

export interface FeatureToggles {
  qr_bill: boolean
  quotes: boolean
  recurring_invoices: boolean
  dunning: boolean
  revenue_overview: boolean
  expenses: boolean
  time_tracking: boolean
  partial_and_credit_notes: boolean
  work_reports: boolean
}

export interface CompanySettings {
  companyName: string
  legalForm: string
  street: string
  zip: string
  city: string
  country: string
  email: string
  phone: string
  website: string
  vatNumber: string
  logoDataUrl: string
  footerText: string
}

export interface BankSettings {
  accountHolder: string
  bankName: string
  iban: string
  qrIban: string
  bic: string
  defaultPaymentTermsDays: number
  defaultCurrency: CurrencyCode
  roundFiveRappen: boolean
}

export interface VatSettings {
  vatMode: VatMode
  defaultVatRateId: string
  rates: VatRate[]
}

export interface DunningLevelSettings {
  graceDays: number
  feeAmount: number
}

export interface DunningSettings {
  level1: DunningLevelSettings
  level2: DunningLevelSettings
  level3: DunningLevelSettings
}

export interface AppSettings {
  company: CompanySettings
  bank: BankSettings
  vat: VatSettings
  numberRanges: Record<NumberRangeKey, NumberRange>
  features: FeatureToggles
  dunning: DunningSettings
  uiLanguage: UiLanguageSetting
  documentLanguage: AppLocale
  importEnabled: boolean
}

export interface Customer {
  id: number
  customerNumber: string
  companyName: string
  contactPerson: string
  email: string
  phone: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  notes: string
  documentLanguage: CustomerDocumentLanguage
  createdAt: string
  updatedAt: string
}

export type CustomerInput = Omit<Customer, 'id' | 'createdAt' | 'updatedAt' | 'documentLanguage'> & {
  documentLanguage?: CustomerDocumentLanguage
}

export interface CatalogItem {
  id: number
  itemType: CatalogItemType
  sku: string
  name: string
  description: string
  unit: string
  defaultUnitPrice: number
  defaultVatRate: number
  createdAt: string
  updatedAt: string
}

export type CatalogItemInput = Omit<CatalogItem, 'id' | 'createdAt' | 'updatedAt'>

export interface DocumentLineItem {
  id: number
  position: number
  itemType: CatalogItemType
  catalogItemId: number | null
  description: string
  quantity: number
  unit: string
  unitPrice: number
  vatRate: number
}

export interface DocumentLineItemInput {
  itemType: CatalogItemType
  catalogItemId: number | null
  description: string
  quantity: number
  unit: string
  unitPrice: number
  vatRate: number
}

export interface Order {
  id: number
  orderNumber: string
  customerId: number
  customerName: string
  title: string
  description: string
  orderDate: string
  plannedServiceDate: string
  status: OrderStatus
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  notes: string
  items: DocumentLineItem[]
  createdAt: string
  updatedAt: string
}

export interface OrderInput {
  customerId: number
  title: string
  description: string
  orderDate: string
  plannedServiceDate: string
  status: OrderStatus
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  notes: string
  items: DocumentLineItemInput[]
}

export interface Invoice {
  id: number
  invoiceNumber: string
  documentType: InvoiceDocumentType
  orderId: number | null
  orderNumber: string
  relatedInvoiceId: number | null
  relatedInvoiceNumber: string
  customerId: number
  customerName: string
  billingName: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  issueDate: string
  dueDate: string
  paidDate: string
  status: InvoiceStatus
  currency: CurrencyCode
  vatMode: VatMode
  subtotal: number
  vatTotal: number
  grandTotal: number
  qrReference: string
  notes: string
  documentLanguage: AppLocale
  externalId: string
  items: DocumentLineItem[]
  createdAt: string
  updatedAt: string
}

export interface InvoiceInput {
  documentType: InvoiceDocumentType
  orderId: number | null
  relatedInvoiceId: number | null
  customerId: number
  billingName: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  issueDate: string
  dueDate: string
  paidDate: string
  status: InvoiceStatus
  currency: CurrencyCode
  notes: string
  documentLanguage?: AppLocale
  externalId?: string
  items: DocumentLineItemInput[]
}

export interface InvoiceListQuery {
  query?: string
  status?: InvoiceStatus | ''
  documentType?: InvoiceDocumentType | ''
}

export interface OrderListQuery {
  query?: string
  status?: OrderStatus | ''
}

export interface Quote {
  id: number
  quoteNumber: string
  customerId: number
  customerName: string
  billingName: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  issueDate: string
  validUntil: string
  status: QuoteStatus
  currency: CurrencyCode
  vatMode: VatMode
  subtotal: number
  vatTotal: number
  grandTotal: number
  notes: string
  documentLanguage: AppLocale
  convertedOrderId: number | null
  convertedInvoiceId: number | null
  items: DocumentLineItem[]
  createdAt: string
  updatedAt: string
}

export interface QuoteInput {
  customerId: number
  billingName: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  issueDate: string
  validUntil: string
  status: QuoteStatus
  currency: CurrencyCode
  notes: string
  documentLanguage?: AppLocale
  items: DocumentLineItemInput[]
}

export interface QuoteListQuery {
  query?: string
  status?: QuoteStatus | ''
}

export interface RecurringTemplate {
  id: number
  title: string
  customerId: number
  customerName: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  interval: RecurringInterval
  startDate: string
  nextRunDate: string
  endDate: string
  active: boolean
  autoMarkOpen: boolean
  currency: CurrencyCode
  notes: string
  items: DocumentLineItem[]
  createdAt: string
  updatedAt: string
}

export interface RecurringTemplateInput {
  title: string
  customerId: number
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  interval: RecurringInterval
  startDate: string
  nextRunDate: string
  endDate: string
  active: boolean
  autoMarkOpen: boolean
  currency: CurrencyCode
  notes: string
  items: DocumentLineItemInput[]
}

export interface RecurringTemplateListQuery {
  query?: string
  active?: boolean | ''
}

export interface RecurringGenerateResult {
  invoices: Invoice[]
  generatedCount: number
}

export interface DunningNotice {
  id: number
  invoiceId: number
  invoiceNumber: string
  level: DunningLevel
  noticeDate: string
  dueDate: string
  feeAmount: number
  totalDue: number
  notes: string
  createdAt: string
}

export interface DunningNoticeInput {
  invoiceId: number
  feeAmount?: number
  dueDate?: string
  notes?: string
  noticeDate?: string
}

export interface DunningCandidate {
  invoiceId: number
  invoiceNumber: string
  customerId: number
  customerName: string
  billingName: string
  issueDate: string
  dueDate: string
  daysOverdue: number
  currentLevel: number
  nextLevel: DunningLevel | null
  lastNoticeDate: string
  openAmount: number
  currency: CurrencyCode
  status: InvoiceStatus
}

export interface TimeEntry {
  id: number
  customerId: number
  customerName: string
  orderId: number | null
  orderNumber: string
  workDate: string
  startTime: string
  endTime: string
  durationHours: number
  hourlyRate: number
  vatRate: number
  description: string
  billable: boolean
  billedInvoiceId: number | null
  billedInvoiceNumber: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface TimeEntryInput {
  customerId: number
  orderId: number | null
  workDate: string
  startTime: string
  endTime: string
  durationHours: number
  hourlyRate: number
  vatRate: number
  description: string
  billable: boolean
  notes: string
}

export interface TimeEntryListQuery {
  query?: string
  customerId?: number | ''
  orderId?: number | ''
  billingStatus?: TimeBillingStatus | ''
}

export interface TimeBillingInput {
  entryIds: number[]
  invoiceId?: number | null
}

export interface WorkReportItem {
  id: number
  position: number
  description: string
  quantity: number
  unit: string
}

export interface WorkReportItemInput {
  description: string
  quantity: number
  unit: string
}

export interface WorkReport {
  id: number
  reportNumber: string
  documentKind: WorkReportKind
  customerId: number
  customerName: string
  orderId: number | null
  orderNumber: string
  serviceDate: string
  billingName: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  title: string
  summary: string
  notes: string
  signedByCustomer: string
  signedByStaff: string
  status: WorkReportStatus
  documentLanguage: AppLocale
  items: WorkReportItem[]
  createdAt: string
  updatedAt: string
}

export interface WorkReportInput {
  documentKind: WorkReportKind
  customerId: number
  orderId: number | null
  serviceDate: string
  billingName: string
  billingStreet: string
  billingZip: string
  billingCity: string
  billingCountry: string
  siteStreet: string
  siteZip: string
  siteCity: string
  siteNotes: string
  title: string
  summary: string
  notes: string
  signedByCustomer: string
  signedByStaff: string
  status: WorkReportStatus
  documentLanguage?: AppLocale
  items: WorkReportItemInput[]
}

export interface WorkReportListQuery {
  query?: string
  status?: WorkReportStatus | ''
  documentKind?: WorkReportKind | ''
  customerId?: number | ''
}

export interface Expense {
  id: number
  expenseDate: string
  supplier: string
  category: ExpenseCategory
  description: string
  netAmount: number
  vatRate: number
  vatAmount: number
  grossAmount: number
  currency: CurrencyCode
  paymentMethod: ExpensePaymentMethod
  receiptFilename: string
  receiptPath: string
  receiptDataBase64: string
  notes: string
  createdAt: string
  updatedAt: string
}

export interface ExpenseInput {
  expenseDate: string
  supplier: string
  category: ExpenseCategory
  description: string
  netAmount: number
  vatRate: number
  currency: CurrencyCode
  paymentMethod: ExpensePaymentMethod
  notes: string
}

export interface ExpenseListQuery {
  query?: string
  category?: ExpenseCategory | ''
  fromDate?: string
  toDate?: string
}

export interface ExpenseTotals {
  count: number
  netAmount: number
  vatAmount: number
  grossAmount: number
}

export interface ExpenseReceiptAttachInput {
  filename: string
  dataBase64: string
}

export interface RevenuePeriodQuery {
  preset: RevenuePeriodPreset
  fromDate?: string
  toDate?: string
  today?: string
}

export interface RevenueMonthRow {
  month: string
  label: string
  paidRevenue: number
  expenses: number
  net: number
}

export interface RevenueVatBucket {
  rate: number
  collectedVat: number
  inputVat: number
}

export interface RevenueOverview {
  preset: RevenuePeriodPreset
  fromDate: string
  toDate: string
  currency: CurrencyCode
  vatLiable: boolean
  expensesEnabled: boolean
  paidRevenue: number
  openReceivables: number
  overdueReceivables: number
  expenses: number
  netBalance: number
  collectedVat: number
  inputVat: number
  vatPayable: number
  months: RevenueMonthRow[]
  vatByRate: RevenueVatBucket[]
}

export interface DashboardStats {
  customerCount: number
  catalogCount: number
  orderCount: number
  openInvoiceCount: number
  overdueInvoiceCount: number
  paidRevenue: number
  paidRevenueCurrency: CurrencyCode
  enabledModuleCount: number
  enabledModules: string[]
  quoteCount: number
  dueRecurringCount: number
  dunningNeededCount: number
  unbilledTimeCount: number
  workReportCount: number
  expenseCount: number
}

export interface BackupPayload {
  format: 'openfaktura-backup'
  version: 1
  exportedAt: string
  appVersion: string
  schemaVersion: number
  tables: {
    settings: Array<Record<string, unknown>>
    customers: Array<Record<string, unknown>>
    catalog_items: Array<Record<string, unknown>>
    orders: Array<Record<string, unknown>>
    order_items: Array<Record<string, unknown>>
    invoices: Array<Record<string, unknown>>
    invoice_items: Array<Record<string, unknown>>
    quotes: Array<Record<string, unknown>>
    quote_items: Array<Record<string, unknown>>
    recurring_templates: Array<Record<string, unknown>>
    recurring_template_items: Array<Record<string, unknown>>
    dunning_notices: Array<Record<string, unknown>>
    time_entries: Array<Record<string, unknown>>
    work_reports: Array<Record<string, unknown>>
    work_report_items: Array<Record<string, unknown>>
    expenses: Array<Record<string, unknown>>
    schema_migrations: Array<Record<string, unknown>>
  }
}

export interface BackupResult {
  canceled: boolean
  filePath?: string
}

export interface PdfExportResult {
  canceled: boolean
  filePath?: string
}

export interface QrBillReadiness {
  enabled: boolean
  ready: boolean
  missingFields: string[]
  message: string
}

export interface CalculationLineInput {
  quantity: number
  unitPrice: number
  vatRate: number
}

export interface CalculationLineResult {
  net: number
  vat: number
  gross: number
}

export interface CalculationTotals {
  net: number
  vatTotal: number
  gross: number
  payable: number
  vatByRate: Array<{ rate: number; net: number; vat: number }>
}

export const FEATURE_LABELS: Record<keyof FeatureToggles, string> = {
  qr_bill: 'QR-Rechnung',
  quotes: 'Angebote / Offerten',
  recurring_invoices: 'Wiederkehrende Rechnungen',
  dunning: 'Mahnwesen',
  revenue_overview: 'Einnahmen-Übersicht',
  expenses: 'Ausgaben & Belege',
  time_tracking: 'Zeiterfassung',
  partial_and_credit_notes: 'Teilrechnungen, Akonto & Gutschriften',
  work_reports: 'Arbeitsrapporte / Lieferscheine'
}

export const NUMBER_RANGE_LABELS: Record<NumberRangeKey, string> = {
  customers: 'Kunden',
  quotes: 'Angebote',
  orders: 'Aufträge',
  invoices: 'Rechnungen',
  credit_notes: 'Gutschriften',
  work_reports: 'Arbeitsrapporte'
}

export const CATALOG_TYPE_LABELS: Record<CatalogItemType, string> = {
  service: 'Dienstleistung',
  product: 'Produkt',
  text: 'Freitext-Vorlage'
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: 'Entwurf',
  in_progress: 'In Arbeit',
  completed: 'Abgeschlossen',
  invoiced: 'Abgerechnet',
  canceled: 'Storniert'
}

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'Entwurf',
  open: 'Offen',
  paid: 'Bezahlt',
  overdue: 'Überfällig',
  canceled: 'Storniert'
}

export const INVOICE_DOCUMENT_TYPE_LABELS: Record<InvoiceDocumentType, string> = {
  invoice: 'Rechnung',
  partial_invoice: 'Teilrechnung',
  credit_note: 'Gutschrift'
}

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: 'Entwurf',
  sent: 'Versendet',
  accepted: 'Angenommen',
  rejected: 'Abgelehnt',
  expired: 'Abgelaufen'
}

export const RECURRING_INTERVAL_LABELS: Record<RecurringInterval, string> = {
  weekly: 'Wöchentlich',
  biweekly: 'Zweiwöchentlich',
  monthly: 'Monatlich',
  quarterly: 'Vierteljährlich',
  yearly: 'Jährlich'
}

export const DUNNING_LEVEL_LABELS: Record<DunningLevel, string> = {
  1: 'Zahlungserinnerung',
  2: '1. Mahnung',
  3: '2. Mahnung'
}

export const TIME_BILLING_STATUS_LABELS: Record<TimeBillingStatus, string> = {
  unbilled: 'Offen / nicht abgerechnet',
  billed: 'Abgerechnet'
}

export const WORK_REPORT_KIND_LABELS: Record<WorkReportKind, string> = {
  work_report: 'Arbeitsrapport',
  delivery_note: 'Lieferschein'
}

export const WORK_REPORT_STATUS_LABELS: Record<WorkReportStatus, string> = {
  draft: 'Entwurf',
  completed: 'Abgeschlossen',
  signed: 'Unterschrieben'
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Reinigungsmittel',
  'Material',
  'Fahrzeug',
  'Büro',
  'Versicherung',
  'Sonstiges'
]

export const EXPENSE_PAYMENT_METHODS: ExpensePaymentMethod[] = ['Bar', 'Bank', 'Karte', 'Sonstiges']

export const REVENUE_PERIOD_LABELS: Record<RevenuePeriodPreset, string> = {
  current_month: 'Aktueller Monat',
  current_quarter: 'Aktuelles Quartal',
  current_year: 'Aktuelles Jahr',
  last_year: 'Letztes Jahr',
  custom: 'Benutzerdefiniert'
}

export const DEFAULT_UNITS = ['Std.', 'Pauschale', 'm²', 'Stk.'] as const
