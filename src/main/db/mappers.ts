import type { CatalogItem, Customer } from '../../shared/types'

export function mapCustomer(row: Record<string, unknown>): Customer {
  return {
    id: Number(row.id),
    customerNumber: String(row.customer_number ?? ''),
    companyName: String(row.company_name ?? ''),
    contactPerson: String(row.contact_person ?? ''),
    email: String(row.email ?? ''),
    phone: String(row.phone ?? ''),
    billingStreet: String(row.billing_street ?? ''),
    billingZip: String(row.billing_zip ?? ''),
    billingCity: String(row.billing_city ?? ''),
    billingCountry: String(row.billing_country ?? ''),
    siteStreet: String(row.site_street ?? ''),
    siteZip: String(row.site_zip ?? ''),
    siteCity: String(row.site_city ?? ''),
    siteNotes: String(row.site_notes ?? ''),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapCatalogItem(row: Record<string, unknown>): CatalogItem {
  return {
    id: Number(row.id),
    itemType: row.item_type as CatalogItem['itemType'],
    sku: String(row.sku ?? ''),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    unit: String(row.unit ?? ''),
    defaultUnitPrice: Number(row.default_unit_price ?? 0),
    defaultVatRate: Number(row.default_vat_rate ?? 0),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}
