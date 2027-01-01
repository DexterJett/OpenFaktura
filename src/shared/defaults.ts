import type {
  AppSettings,
  DunningSettings,
  FeatureToggles,
  NumberRange,
  NumberRangeKey,
  VatRate
} from './types'

export const DEFAULT_VAT_RATES: VatRate[] = [
  { id: 'standard', name: 'Normalsatz', rate: 8.1 },
  { id: 'reduced', name: 'Reduzierter Satz', rate: 2.6 },
  { id: 'lodging', name: 'Sondersatz Beherbergung', rate: 3.8 },
  { id: 'zero', name: 'Nullsatz / befreit', rate: 0 }
]

export const DEFAULT_FEATURES: FeatureToggles = {
  qr_bill: true,
  quotes: true,
  recurring_invoices: true,
  dunning: true,
  revenue_overview: true,
  expenses: true,
  time_tracking: true,
  partial_and_credit_notes: true,
  work_reports: true
}

function range(prefix: string, pattern: string, padding = 4): NumberRange {
  return { prefix, pattern, nextNumber: 1, padding }
}

export const DEFAULT_NUMBER_RANGES: Record<NumberRangeKey, NumberRange> = {
  customers: range('K-', '{prefix}{number}'),
  quotes: range('AN-', '{prefix}{year}-{number}'),
  orders: range('AU-', '{prefix}{year}-{number}'),
  invoices: range('RE-', '{prefix}{year}-{number}'),
  credit_notes: range('GS-', '{prefix}{year}-{number}'),
  work_reports: range('AR-', '{prefix}{year}-{number}')
}

export const DEFAULT_DUNNING_SETTINGS: DunningSettings = {
  level1: { graceDays: 10, feeAmount: 0 },
  level2: { graceDays: 10, feeAmount: 20 },
  level3: { graceDays: 10, feeAmount: 40 }
}

export const DEFAULT_SETTINGS: AppSettings = {
  company: {
    companyName: '',
    legalForm: 'Einzelunternehmen',
    street: '',
    zip: '',
    city: '',
    country: 'LI',
    email: '',
    phone: '',
    website: '',
    vatNumber: '',
    logoDataUrl: '',
    footerText: 'Vielen Dank für Ihren Auftrag.'
  },
  bank: {
    accountHolder: '',
    bankName: '',
    iban: '',
    qrIban: '',
    bic: '',
    defaultPaymentTermsDays: 30,
    defaultCurrency: 'CHF',
    roundFiveRappen: true
  },
  vat: {
    vatMode: 'vat_liable',
    defaultVatRateId: 'standard',
    rates: DEFAULT_VAT_RATES
  },
  numberRanges: DEFAULT_NUMBER_RANGES,
  features: DEFAULT_FEATURES,
  dunning: DEFAULT_DUNNING_SETTINGS,
  uiLanguage: 'system',
  documentLanguage: 'de',
  importEnabled: true
}
