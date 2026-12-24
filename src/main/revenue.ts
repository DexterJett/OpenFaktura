import { refreshOverdueInvoices } from './db/invoicesRepo'
import { listExpenses } from './db/expensesRepo'
import { getSettings } from './db/settingsRepo'
import type { AppDatabase } from './db/database'
import { monthLabelDe, monthsInRange, resolveRevenuePeriod, revenueOverviewToCsv } from '../shared/domain/revenue'
import { roundHalfUp } from '../shared/domain/money'
import type { Invoice, RevenueOverview, RevenuePeriodQuery, RevenueVatBucket } from '../shared/types'

function inRange(date: string, fromDate: string, toDate: string): boolean {
  return Boolean(date) && date >= fromDate && date <= toDate
}

function paidDateOf(invoice: Invoice): string {
  return invoice.paidDate || invoice.issueDate
}

function signedAmount(invoice: Invoice, amount: number): number {
  return invoice.documentType === 'credit_note' ? -amount : amount
}

export function getRevenueOverview(db: AppDatabase, query: RevenuePeriodQuery): RevenueOverview {
  refreshOverdueInvoices(db, query.today)
  const settings = getSettings(db)
  const period = resolveRevenuePeriod(query)
  const invoices = db
    .all<Record<string, unknown>>(
      `SELECT invoices.*, customers.company_name AS customer_name, '' AS order_number, '' AS related_invoice_number
       FROM invoices
       JOIN customers ON customers.id = invoices.customer_id`
    )
    .map((row) => ({
      id: Number(row.id),
      documentType: row.document_type as Invoice['documentType'],
      status: row.status as Invoice['status'],
      issueDate: String(row.issue_date ?? ''),
      dueDate: String(row.due_date ?? ''),
      paidDate: String(row.paid_date ?? ''),
      grandTotal: Number(row.grand_total ?? 0),
      vatTotal: Number(row.vat_total ?? 0),
      vatMode: row.vat_mode as Invoice['vatMode']
    }))

  const paidInvoices = invoices.filter(
    (invoice) =>
      invoice.status === 'paid' &&
      invoice.documentType !== undefined &&
      inRange(paidDateOf(invoice as Invoice), period.fromDate, period.toDate)
  )
  const openInvoices = invoices.filter(
    (invoice) =>
      invoice.documentType !== 'credit_note' &&
      invoice.status === 'open' &&
      inRange(invoice.issueDate, period.fromDate, period.toDate)
  )
  const overdueInvoices = invoices.filter(
    (invoice) =>
      invoice.documentType !== 'credit_note' &&
      invoice.status === 'overdue' &&
      inRange(invoice.issueDate, period.fromDate, period.toDate)
  )

  const paidRevenue = roundHalfUp(
    paidInvoices.reduce((sum, invoice) => sum + signedAmount(invoice as Invoice, invoice.grandTotal), 0),
    2
  )
  const collectedVat = roundHalfUp(
    paidInvoices.reduce((sum, invoice) => sum + signedAmount(invoice as Invoice, invoice.vatTotal), 0),
    2
  )
  const openReceivables = roundHalfUp(
    openInvoices.reduce((sum, invoice) => sum + invoice.grandTotal, 0),
    2
  )
  const overdueReceivables = roundHalfUp(
    overdueInvoices.reduce((sum, invoice) => sum + invoice.grandTotal, 0),
    2
  )

  const expensesEnabled = settings.features.expenses
  const expenses = expensesEnabled
    ? listExpenses(db, { fromDate: period.fromDate, toDate: period.toDate })
    : []
  const expenseTotal = roundHalfUp(
    expenses.reduce((sum, expense) => sum + expense.grossAmount, 0),
    2
  )
  const inputVat = roundHalfUp(
    expenses.reduce((sum, expense) => sum + expense.vatAmount, 0),
    2
  )

  const months = monthsInRange(period.fromDate, period.toDate).map((month) => {
    const monthPaid = paidInvoices
      .filter((invoice) => paidDateOf(invoice as Invoice).startsWith(month))
      .reduce((sum, invoice) => sum + signedAmount(invoice as Invoice, invoice.grandTotal), 0)
    const monthExpenses = expenses
      .filter((expense) => expense.expenseDate.startsWith(month))
      .reduce((sum, expense) => sum + expense.grossAmount, 0)
    const paid = roundHalfUp(monthPaid, 2)
    const spent = roundHalfUp(monthExpenses, 2)
    return {
      month,
      label: monthLabelDe(month),
      paidRevenue: paid,
      expenses: spent,
      net: roundHalfUp(paid - spent, 2)
    }
  })

  const vatMap = new Map<number, RevenueVatBucket>()
  if (settings.vat.vatMode === 'vat_liable') {
    for (const invoice of paidInvoices) {
      const items = db.all<Record<string, unknown>>(
        'SELECT quantity, unit_price, vat_rate, item_type FROM invoice_items WHERE invoice_id = ?',
        [invoice.id]
      )
      for (const item of items) {
        if (item.item_type === 'text' && Number(item.unit_price) === 0) {
          continue
        }
        const rate = Number(item.vat_rate ?? 0)
        const net = roundHalfUp(Number(item.quantity ?? 0) * Number(item.unit_price ?? 0), 2)
        const vat = roundHalfUp(net * (rate / 100), 2)
        const bucket = vatMap.get(rate) ?? { rate, collectedVat: 0, inputVat: 0 }
        bucket.collectedVat = roundHalfUp(
          bucket.collectedVat + signedAmount(invoice as Invoice, vat),
          2
        )
        vatMap.set(rate, bucket)
      }
    }
    for (const expense of expenses) {
      const bucket = vatMap.get(expense.vatRate) ?? { rate: expense.vatRate, collectedVat: 0, inputVat: 0 }
      bucket.inputVat = roundHalfUp(bucket.inputVat + expense.vatAmount, 2)
      vatMap.set(expense.vatRate, bucket)
    }
  }

  return {
    preset: period.preset,
    fromDate: period.fromDate,
    toDate: period.toDate,
    currency: settings.bank.defaultCurrency,
    vatLiable: settings.vat.vatMode === 'vat_liable',
    expensesEnabled,
    paidRevenue,
    openReceivables,
    overdueReceivables,
    expenses: expenseTotal,
    netBalance: roundHalfUp(paidRevenue - expenseTotal, 2),
    collectedVat: settings.vat.vatMode === 'vat_liable' ? collectedVat : 0,
    inputVat: settings.vat.vatMode === 'vat_liable' ? inputVat : 0,
    vatPayable:
      settings.vat.vatMode === 'vat_liable' ? roundHalfUp(collectedVat - inputVat, 2) : 0,
    months,
    vatByRate: [...vatMap.values()].sort((a, b) => b.rate - a.rate)
  }
}

export function exportRevenueCsv(db: AppDatabase, query: RevenuePeriodQuery): string {
  return revenueOverviewToCsv(getRevenueOverview(db, query))
}
