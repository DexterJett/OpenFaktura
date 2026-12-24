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

export interface AppSettings {
  company: CompanySettings
  bank: BankSettings
  vat: VatSettings
  numberRanges: Record<NumberRangeKey, NumberRange>
  features: FeatureToggles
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
  createdAt: string
  updatedAt: string
}

export type CustomerInput = Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>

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

export interface DashboardStats {
  customerCount: number
  catalogCount: number
  enabledModuleCount: number
  enabledModules: string[]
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
    schema_migrations: Array<Record<string, unknown>>
  }
}

export interface BackupResult {
  canceled: boolean
  filePath?: string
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

export const DEFAULT_UNITS = ['Std.', 'Pauschale', 'm²', 'Stk.'] as const
