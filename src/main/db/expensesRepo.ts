import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import {
  calculateExpenseAmounts,
  expensesToCsv,
  isExpenseCategory,
  sumExpenseTotals
} from '../../shared/domain/expenses'
import type {
  CurrencyCode,
  Expense,
  ExpenseInput,
  ExpenseListQuery,
  ExpensePaymentMethod,
  ExpenseReceiptAttachInput,
  ExpenseTotals
} from '../../shared/types'
import { EXPENSE_PAYMENT_METHODS } from '../../shared/types'
import type { AppDatabase } from './database'
import { mapExpense } from './mappers'
import { getSettings } from './settingsRepo'

const CURRENCIES: CurrencyCode[] = ['CHF', 'EUR']
const ALLOWED_RECEIPT_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg'])

function nowIso(): string {
  return new Date().toISOString()
}

function normalizeInput(db: AppDatabase, input: ExpenseInput): ExpenseInput & {
  vatAmount: number
  grossAmount: number
} {
  const expenseDate = input.expenseDate.trim() || todayIsoDate()
  if (!isIsoDate(expenseDate)) {
    throw new Error('Belegdatum ist ungültig.')
  }
  const supplier = input.supplier.trim()
  if (!supplier) {
    throw new Error('Lieferant ist erforderlich.')
  }
  if (!isExpenseCategory(input.category)) {
    throw new Error('Ungültige Kategorie.')
  }
  if (!CURRENCIES.includes(input.currency)) {
    throw new Error('Ungültige Währung.')
  }
  if (!EXPENSE_PAYMENT_METHODS.includes(input.paymentMethod as ExpensePaymentMethod)) {
    throw new Error('Ungültige Zahlungsart.')
  }
  const settings = getSettings(db)
  const amounts = calculateExpenseAmounts(
    input.netAmount,
    input.vatRate,
    settings.vat.vatMode === 'vat_liable'
  )
  if (amounts.netAmount < 0) {
    throw new Error('Nettobetrag darf nicht negativ sein.')
  }
  return {
    expenseDate,
    supplier,
    category: input.category,
    description: input.description.trim(),
    netAmount: amounts.netAmount,
    vatRate: amounts.vatRate,
    currency: input.currency,
    paymentMethod: input.paymentMethod,
    notes: input.notes.trim(),
    vatAmount: amounts.vatAmount,
    grossAmount: amounts.grossAmount
  }
}

export function listExpenses(db: AppDatabase, query: ExpenseListQuery = {}): Expense[] {
  const clauses: string[] = []
  const params: string[] = []
  const search = query.query?.trim() ?? ''
  if (search) {
    const like = `%${search}%`
    clauses.push(
      `(supplier LIKE ? OR description LIKE ? OR category LIKE ? OR notes LIKE ? OR receipt_filename LIKE ?)`
    )
    params.push(like, like, like, like, like)
  }
  if (query.category) {
    clauses.push('category = ?')
    params.push(query.category)
  }
  if (query.fromDate) {
    clauses.push('expense_date >= ?')
    params.push(query.fromDate)
  }
  if (query.toDate) {
    clauses.push('expense_date <= ?')
    params.push(query.toDate)
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `SELECT * FROM expenses ${where} ORDER BY expense_date DESC, id DESC`,
      params
    )
    .map(mapExpense)
}

export function getExpense(db: AppDatabase, id: number): Expense | undefined {
  const row = db.get<Record<string, unknown>>('SELECT * FROM expenses WHERE id = ?', [id])
  return row ? mapExpense(row) : undefined
}

export function createExpense(db: AppDatabase, input: ExpenseInput): Expense {
  const data = normalizeInput(db, input)
  const timestamp = nowIso()
  db.run(
    `INSERT INTO expenses (
      expense_date, supplier, category, description, net_amount, vat_rate, vat_amount, gross_amount,
      currency, payment_method, receipt_filename, receipt_path, receipt_data_base64, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', ?, ?, ?)`,
    [
      data.expenseDate,
      data.supplier,
      data.category,
      data.description,
      data.netAmount,
      data.vatRate,
      data.vatAmount,
      data.grossAmount,
      data.currency,
      data.paymentMethod,
      data.notes,
      timestamp,
      timestamp
    ]
  )
  db.persist()
  const created = db.get<{ id: number }>('SELECT last_insert_rowid() AS id')
  const expense = created ? getExpense(db, created.id) : undefined
  if (!expense) {
    throw new Error('Ausgabe konnte nicht gespeichert werden.')
  }
  return expense
}

export function updateExpense(db: AppDatabase, id: number, input: ExpenseInput): Expense {
  const existing = getExpense(db, id)
  if (!existing) {
    throw new Error('Ausgabe wurde nicht gefunden.')
  }
  const data = normalizeInput(db, input)
  db.run(
    `UPDATE expenses SET
      expense_date = ?, supplier = ?, category = ?, description = ?, net_amount = ?, vat_rate = ?,
      vat_amount = ?, gross_amount = ?, currency = ?, payment_method = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.expenseDate,
      data.supplier,
      data.category,
      data.description,
      data.netAmount,
      data.vatRate,
      data.vatAmount,
      data.grossAmount,
      data.currency,
      data.paymentMethod,
      data.notes,
      nowIso(),
      id
    ]
  )
  db.persist()
  const updated = getExpense(db, id)
  if (!updated) {
    throw new Error('Ausgabe konnte nicht aktualisiert werden.')
  }
  return updated
}

function safeReceiptName(filename: string): string {
  const base = basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')
  return base || 'beleg'
}

export function attachExpenseReceipt(
  db: AppDatabase,
  id: number,
  input: ExpenseReceiptAttachInput,
  receiptsDir?: string | null
): Expense {
  const existing = getExpense(db, id)
  if (!existing) {
    throw new Error('Ausgabe wurde nicht gefunden.')
  }
  const filename = safeReceiptName(input.filename)
  const extension = extname(filename).toLowerCase()
  if (!ALLOWED_RECEIPT_EXTENSIONS.has(extension)) {
    throw new Error('Bitte einen Beleg als PDF, PNG oder JPG anhängen.')
  }
  const dataBase64 = input.dataBase64.trim()
  if (!dataBase64) {
    throw new Error('Der Beleg ist leer.')
  }

  let receiptPath = existing.receiptPath
  if (receiptsDir) {
    mkdirSync(receiptsDir, { recursive: true })
    receiptPath = join(receiptsDir, `${id}-${filename}`)
    writeFileSync(receiptPath, Buffer.from(dataBase64, 'base64'))
  }

  db.run(
    `UPDATE expenses SET receipt_filename = ?, receipt_path = ?, receipt_data_base64 = ?, updated_at = ?
     WHERE id = ?`,
    [filename, receiptPath, dataBase64, nowIso(), id]
  )
  db.persist()
  const updated = getExpense(db, id)
  if (!updated) {
    throw new Error('Beleg konnte nicht gespeichert werden.')
  }
  return updated
}

export function resolveExpenseReceiptPath(expense: Expense, receiptsDir?: string | null): string {
  if (expense.receiptPath && existsSync(expense.receiptPath)) {
    return expense.receiptPath
  }
  if (!expense.receiptDataBase64) {
    throw new Error('Zu dieser Ausgabe ist kein Beleg hinterlegt.')
  }
  const targetDir = receiptsDir || join(process.cwd(), '.openfaktura-receipts')
  mkdirSync(targetDir, { recursive: true })
  const target = join(targetDir, `${expense.id}-${safeReceiptName(expense.receiptFilename || 'beleg.pdf')}`)
  writeFileSync(target, Buffer.from(expense.receiptDataBase64, 'base64'))
  return target
}

export function deleteExpense(db: AppDatabase, id: number): void {
  const existing = getExpense(db, id)
  if (!existing) {
    throw new Error('Ausgabe wurde nicht gefunden.')
  }
  if (existing.receiptPath && existsSync(existing.receiptPath)) {
    try {
      unlinkSync(existing.receiptPath)
    } catch {
      // Ignore missing receipt files during cleanup.
    }
  }
  db.run('DELETE FROM expenses WHERE id = ?', [id])
  db.persist()
}

export function expenseTotals(db: AppDatabase, query: ExpenseListQuery = {}): ExpenseTotals {
  return sumExpenseTotals(listExpenses(db, query))
}

export function exportExpensesCsv(db: AppDatabase, query: ExpenseListQuery = {}): string {
  return expensesToCsv(listExpenses(db, query))
}

export function countExpenses(db: AppDatabase): number {
  const row = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM expenses')
  return Number(row?.count ?? 0)
}
