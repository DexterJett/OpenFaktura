import { t } from '../i18n'
import type { AppSettings, Expense, ExpenseCategory, ExpenseInput, ExpenseListQuery, ExpenseTotals } from '../types'
import { EXPENSE_CATEGORIES } from '../types'
import { todayIsoDate } from './dates'
import { defaultVatRate } from './documents'
import { roundHalfUp } from './money'
import { formatCsvNumber, toCsv } from './csv'

export function emptyExpense(settings: AppSettings): ExpenseInput {
  return {
    expenseDate: todayIsoDate(),
    supplier: '',
    category: 'Sonstiges',
    description: '',
    netAmount: 0,
    vatRate: defaultVatRate(settings),
    currency: settings.bank.defaultCurrency,
    paymentMethod: 'Bank',
    notes: ''
  }
}

export function calculateExpenseAmounts(
  netAmount: number,
  vatRate: number,
  vatLiable: boolean
): { netAmount: number; vatRate: number; vatAmount: number; grossAmount: number } {
  const net = roundHalfUp(Number(netAmount) || 0, 2)
  const rate = vatLiable ? roundHalfUp(Number(vatRate) || 0, 1) : 0
  const vatAmount = roundHalfUp(net * (rate / 100), 2)
  return {
    netAmount: net,
    vatRate: rate,
    vatAmount,
    grossAmount: roundHalfUp(net + vatAmount, 2)
  }
}

export function isExpenseCategory(value: string): value is ExpenseCategory {
  return EXPENSE_CATEGORIES.includes(value as ExpenseCategory)
}

export function expenseMatchesQuery(expense: Expense, query: ExpenseListQuery): boolean {
  const search = query.query?.trim().toLowerCase() ?? ''
  if (search) {
    const haystack = [expense.supplier, expense.description, expense.category, expense.notes, expense.receiptFilename]
      .join(' ')
      .toLowerCase()
    if (!haystack.includes(search)) {
      return false
    }
  }
  if (query.category && expense.category !== query.category) {
    return false
  }
  if (query.fromDate && expense.expenseDate < query.fromDate) {
    return false
  }
  if (query.toDate && expense.expenseDate > query.toDate) {
    return false
  }
  return true
}

export function sumExpenseTotals(expenses: Expense[]): ExpenseTotals {
  return expenses.reduce<ExpenseTotals>(
    (totals, expense) => ({
      count: totals.count + 1,
      netAmount: roundHalfUp(totals.netAmount + expense.netAmount, 2),
      vatAmount: roundHalfUp(totals.vatAmount + expense.vatAmount, 2),
      grossAmount: roundHalfUp(totals.grossAmount + expense.grossAmount, 2)
    }),
    { count: 0, netAmount: 0, vatAmount: 0, grossAmount: 0 }
  )
}

export function expensesToCsv(expenses: Expense[]): string {
  return toCsv(
    [
      t('csv.date'),
      t('csv.supplier'),
      t('csv.category'),
      t('csv.description'),
      t('csv.net'),
      t('csv.vatRate'),
      t('csv.vat'),
      t('csv.gross'),
      t('csv.currency'),
      t('csv.paymentMethod'),
      t('csv.receipt'),
      t('csv.notes')
    ],
    expenses.map((expense) => [
      expense.expenseDate,
      expense.supplier,
      expense.category,
      expense.description,
      formatCsvNumber(expense.netAmount),
      formatCsvNumber(expense.vatRate),
      formatCsvNumber(expense.vatAmount),
      formatCsvNumber(expense.grossAmount),
      expense.currency,
      expense.paymentMethod,
      expense.receiptFilename,
      expense.notes
    ])
  )
}
