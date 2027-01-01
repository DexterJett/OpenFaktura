import { parseAppLocale, parseCustomerDocumentLanguage } from '../../shared/i18n/locales'
import type {
  CatalogItem,
  CatalogItemType,
  CurrencyCode,
  Customer,
  DocumentLineItem,
  DunningLevel,
  DunningNotice,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  Invoice,
  InvoiceDocumentType,
  InvoiceStatus,
  Order,
  OrderStatus,
  Quote,
  QuoteStatus,
  RecurringInterval,
  RecurringTemplate,
  TimeEntry,
  VatMode,
  WorkReport,
  WorkReportItem,
  WorkReportKind,
  WorkReportStatus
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
    documentLanguage: parseCustomerDocumentLanguage(row.document_language),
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
    documentLanguage: parseAppLocale(row.document_language),
    externalId: String(row.external_id ?? ''),
    items,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapQuote(row: Record<string, unknown>, items: DocumentLineItem[] = []): Quote {
  return {
    id: Number(row.id),
    quoteNumber: String(row.quote_number ?? ''),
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
    validUntil: String(row.valid_until ?? ''),
    status: row.status as QuoteStatus,
    currency: row.currency as CurrencyCode,
    vatMode: row.vat_mode as VatMode,
    subtotal: Number(row.subtotal ?? 0),
    vatTotal: Number(row.vat_total ?? 0),
    grandTotal: Number(row.grand_total ?? 0),
    notes: String(row.notes ?? ''),
    documentLanguage: parseAppLocale(row.document_language),
    convertedOrderId: row.converted_order_id == null ? null : Number(row.converted_order_id),
    convertedInvoiceId: row.converted_invoice_id == null ? null : Number(row.converted_invoice_id),
    items,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapRecurringTemplate(
  row: Record<string, unknown>,
  items: DocumentLineItem[] = []
): RecurringTemplate {
  return {
    id: Number(row.id),
    title: String(row.title ?? ''),
    customerId: Number(row.customer_id),
    customerName: String(row.customer_name ?? ''),
    siteStreet: String(row.site_street ?? ''),
    siteZip: String(row.site_zip ?? ''),
    siteCity: String(row.site_city ?? ''),
    siteNotes: String(row.site_notes ?? ''),
    interval: row.interval as RecurringInterval,
    startDate: String(row.start_date ?? ''),
    nextRunDate: String(row.next_run_date ?? ''),
    endDate: String(row.end_date ?? ''),
    active: Number(row.active ?? 0) === 1,
    autoMarkOpen: Number(row.auto_mark_open ?? 0) === 1,
    currency: row.currency as CurrencyCode,
    notes: String(row.notes ?? ''),
    items,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapTimeEntry(row: Record<string, unknown>): TimeEntry {
  return {
    id: Number(row.id),
    customerId: Number(row.customer_id),
    customerName: String(row.customer_name ?? ''),
    orderId: row.order_id == null ? null : Number(row.order_id),
    orderNumber: String(row.order_number ?? ''),
    workDate: String(row.work_date ?? ''),
    startTime: String(row.start_time ?? ''),
    endTime: String(row.end_time ?? ''),
    durationHours: Number(row.duration_hours ?? 0),
    hourlyRate: Number(row.hourly_rate ?? 0),
    vatRate: Number(row.vat_rate ?? 0),
    description: String(row.description ?? ''),
    billable: Number(row.billable ?? 0) === 1,
    billedInvoiceId: row.billed_invoice_id == null ? null : Number(row.billed_invoice_id),
    billedInvoiceNumber: String(row.billed_invoice_number ?? ''),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapWorkReportItem(row: Record<string, unknown>): WorkReportItem {
  return {
    id: Number(row.id),
    position: Number(row.position ?? 0),
    description: String(row.description ?? ''),
    quantity: Number(row.quantity ?? 0),
    unit: String(row.unit ?? '')
  }
}

export function mapWorkReport(row: Record<string, unknown>, items: WorkReportItem[] = []): WorkReport {
  return {
    id: Number(row.id),
    reportNumber: String(row.report_number ?? ''),
    documentKind: row.document_kind as WorkReportKind,
    customerId: Number(row.customer_id),
    customerName: String(row.customer_name ?? ''),
    orderId: row.order_id == null ? null : Number(row.order_id),
    orderNumber: String(row.order_number ?? ''),
    serviceDate: String(row.service_date ?? ''),
    billingName: String(row.billing_name ?? ''),
    billingStreet: String(row.billing_street ?? ''),
    billingZip: String(row.billing_zip ?? ''),
    billingCity: String(row.billing_city ?? ''),
    billingCountry: String(row.billing_country ?? ''),
    siteStreet: String(row.site_street ?? ''),
    siteZip: String(row.site_zip ?? ''),
    siteCity: String(row.site_city ?? ''),
    siteNotes: String(row.site_notes ?? ''),
    title: String(row.title ?? ''),
    summary: String(row.summary ?? ''),
    notes: String(row.notes ?? ''),
    signedByCustomer: String(row.signed_by_customer ?? ''),
    signedByStaff: String(row.signed_by_staff ?? ''),
    status: row.status as WorkReportStatus,
    documentLanguage: parseAppLocale(row.document_language),
    items,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapExpense(row: Record<string, unknown>): Expense {
  return {
    id: Number(row.id),
    expenseDate: String(row.expense_date ?? ''),
    supplier: String(row.supplier ?? ''),
    category: row.category as ExpenseCategory,
    description: String(row.description ?? ''),
    netAmount: Number(row.net_amount ?? 0),
    vatRate: Number(row.vat_rate ?? 0),
    vatAmount: Number(row.vat_amount ?? 0),
    grossAmount: Number(row.gross_amount ?? 0),
    currency: row.currency as CurrencyCode,
    paymentMethod: row.payment_method as ExpensePaymentMethod,
    receiptFilename: String(row.receipt_filename ?? ''),
    receiptPath: String(row.receipt_path ?? ''),
    receiptDataBase64: String(row.receipt_data_base64 ?? ''),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? '')
  }
}

export function mapDunningNotice(row: Record<string, unknown>): DunningNotice {
  return {
    id: Number(row.id),
    invoiceId: Number(row.invoice_id),
    invoiceNumber: String(row.invoice_number ?? ''),
    level: Number(row.level) as DunningLevel,
    noticeDate: String(row.notice_date ?? ''),
    dueDate: String(row.due_date ?? ''),
    feeAmount: Number(row.fee_amount ?? 0),
    totalDue: Number(row.total_due ?? 0),
    notes: String(row.notes ?? ''),
    createdAt: String(row.created_at ?? '')
  }
}
