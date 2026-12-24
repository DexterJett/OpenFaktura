import type {
  CatalogItem,
  CatalogItemType,
  CurrencyCode,
  Customer,
  DocumentLineItem,
  Invoice,
  InvoiceDocumentType,
  InvoiceStatus,
  Order,
  OrderStatus,
  VatMode
} from '../../shared/types'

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

export function mapDocumentLineItem(row: Record<string, unknown>): DocumentLineItem {
  return {
    id: Number(row.id),
    position: Number(row.position ?? 0),
    itemType: row.item_type as CatalogItemType,
    catalogItemId: row.catalog_item_id == null ? null : Number(row.catalog_item_id),
    description: String(row.description ?? ''),
    quantity: Number(row.quantity ?? 0),
    unit: String(row.unit ?? ''),
    unitPrice: Number(row.unit_price ?? 0),
    vatRate: Number(row.vat_rate ?? 0)
  }
}

export function mapOrder(row: Record<string, unknown>, items: DocumentLineItem[] = []): Order {
  return {
    id: Number(row.id),
    orderNumber: String(row.order_number ?? ''),
    customerId: Number(row.customer_id),
    customerName: String(row.customer_name ?? ''),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    orderDate: String(row.order_date ?? ''),
    plannedServiceDate: String(row.planned_service_date ?? ''),
    status: row.status as OrderStatus,
    siteStreet: String(row.site_street ?? ''),
    siteZip: String(row.site_zip ?? ''),
    siteCity: String(row.site_city ?? ''),
    siteNotes: String(row.site_notes ?? ''),
    notes: String(row.notes ?? ''),
    items,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapInvoice(row: Record<string, unknown>, items: DocumentLineItem[] = []): Invoice {
  return {
    id: Number(row.id),
    invoiceNumber: String(row.invoice_number ?? ''),
    documentType: row.document_type as InvoiceDocumentType,
    orderId: row.order_id == null ? null : Number(row.order_id),
    orderNumber: String(row.order_number ?? ''),
    relatedInvoiceId: row.related_invoice_id == null ? null : Number(row.related_invoice_id),
    relatedInvoiceNumber: String(row.related_invoice_number ?? ''),
    customerId: Number(row.customer_id),
    customerName: String(row.customer_name ?? ''),
    billingName: String(row.billing_name ?? ''),
    billingStreet: String(row.billing_street ?? ''),
    billingZip: String(row.billing_zip ?? ''),
    billingCity: String(row.billing_city ?? ''),
    billingCountry: String(row.billing_country ?? ''),
    siteStreet: String(row.site_street ?? ''),
    siteZip: String(row.site_zip ?? ''),
    siteCity: String(row.site_city ?? ''),
    siteNotes: String(row.site_notes ?? ''),
    issueDate: String(row.issue_date ?? ''),
    dueDate: String(row.due_date ?? ''),
    paidDate: String(row.paid_date ?? ''),
    status: row.status as InvoiceStatus,
    currency: row.currency as CurrencyCode,
    vatMode: row.vat_mode as VatMode,
    subtotal: Number(row.subtotal ?? 0),
    vatTotal: Number(row.vat_total ?? 0),
    grandTotal: Number(row.grand_total ?? 0),
    qrReference: String(row.qr_reference ?? ''),
    notes: String(row.notes ?? ''),
    items,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}
