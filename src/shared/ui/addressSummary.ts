import { t } from '../i18n'

export const EMPTY_ADDRESS_HINT = 'Adresse noch leer – zum Ausfüllen klicken'

export interface DocumentAddressFields {
  billingName?: string
  billingStreet?: string
  billingZip?: string
  billingCity?: string
  siteStreet?: string
  siteZip?: string
  siteCity?: string
  siteNotes?: string
}

export interface AddressSummary {
  empty: boolean
  billing: string
  site: string
  text: string
}

function trim(value?: string): string {
  return (value ?? '').trim()
}

export function formatLocality(zip?: string, city?: string): string {
  return [trim(zip), trim(city)].filter(Boolean).join(' ')
}

export function formatStreetAddress(street?: string, zip?: string, city?: string): string {
  return [trim(street), formatLocality(zip, city)].filter(Boolean).join(', ')
}

export function formatBillingSummary(fields: DocumentAddressFields): string {
  return [trim(fields.billingName), formatStreetAddress(fields.billingStreet, fields.billingZip, fields.billingCity)]
    .filter(Boolean)
    .join(', ')
}

export function formatSiteSummary(fields: DocumentAddressFields): string {
  return formatStreetAddress(fields.siteStreet, fields.siteZip, fields.siteCity)
}

export function isBillingAddressPopulated(fields: DocumentAddressFields): boolean {
  return Boolean(formatBillingSummary(fields))
}

export function isSiteAddressPopulated(fields: DocumentAddressFields): boolean {
  return Boolean(formatSiteSummary(fields) || trim(fields.siteNotes))
}

export function isDocumentAddressPopulated(
  fields: DocumentAddressFields,
  options: { includeBilling?: boolean } = {}
): boolean {
  const includeBilling = options.includeBilling !== false
  return (includeBilling && isBillingAddressPopulated(fields)) || isSiteAddressPopulated(fields)
}

export function shouldStartAddressExpanded(
  fields: DocumentAddressFields,
  options: { includeBilling?: boolean } = {}
): boolean {
  return !isDocumentAddressPopulated(fields, options)
}

export function shouldCollapseAddressAfterCustomerSelect(
  customerId: number,
  fields: DocumentAddressFields,
  options: { includeBilling?: boolean } = {}
): boolean {
  return customerId > 0 && isDocumentAddressPopulated(fields, options)
}

export function buildAddressSummary(
  fields: DocumentAddressFields,
  options: { includeBilling?: boolean } = {}
): AddressSummary {
  const includeBilling = options.includeBilling !== false
  const billing = includeBilling ? formatBillingSummary(fields) : ''
  const siteAddress = formatSiteSummary(fields)
  const siteNotes = trim(fields.siteNotes)
  const site = siteAddress || siteNotes
  const empty = !isDocumentAddressPopulated(fields, options)

  if (empty) {
    return { empty: true, billing: '', site: '', text: t('common.emptyAddressHint') }
  }

  if (!includeBilling) {
    return { empty: false, billing: '', site, text: site }
  }

  const sitePart = site ? t('common.objectPrefix', { site }) : ''
  const text = [billing, sitePart].filter(Boolean).join(' · ')
  return { empty: false, billing, site, text }
}
