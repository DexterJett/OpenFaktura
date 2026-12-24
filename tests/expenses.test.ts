import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  attachExpenseReceipt,
  createExpense,
  deleteExpense,
  expenseTotals,
  exportExpensesCsv,
  getExpense,
  listExpenses,
  resolveExpenseReceiptPath,
  updateExpense
} from '../src/main/db/expensesRepo'
import { createTestDb } from './helpers'

describe('expenses', () => {
  it('creates, updates, filters, totals and deletes expenses', async () => {
    const db = await createTestDb()
    const created = createExpense(db, {
      expenseDate: '2026-03-09',
      supplier: 'Putzmarkt AG',
      category: 'Reinigungsmittel',
      description: 'Allzweckreiniger',
      netAmount: 40,
      vatRate: 8.1,
      currency: 'CHF',
      paymentMethod: 'Bank',
      notes: ''
    })
    expect(created.vatAmount).toBe(3.24)
    expect(created.grossAmount).toBe(43.24)

    const updated = updateExpense(db, created.id, {
      ...created,
      netAmount: 50,
      description: 'Allzweckreiniger Nachkauf'
    })
    expect(updated.grossAmount).toBe(54.05)

    createExpense(db, {
      expenseDate: '2026-04-02',
      supplier: 'Garage',
      category: 'Fahrzeug',
      description: 'Service',
      netAmount: 200,
      vatRate: 8.1,
      currency: 'CHF',
      paymentMethod: 'Karte',
      notes: ''
    })

    expect(listExpenses(db, { category: 'Reinigungsmittel' })).toHaveLength(1)
    expect(listExpenses(db, { fromDate: '2026-04-01', toDate: '2026-04-30' })).toHaveLength(1)
    expect(listExpenses(db, { query: 'Putzmarkt' })).toHaveLength(1)
    expect(expenseTotals(db, { category: 'Reinigungsmittel' }).grossAmount).toBe(54.05)

    deleteExpense(db, created.id)
    expect(getExpense(db, created.id)).toBeUndefined()
    db.close()
  })

  it('stores a receipt and exports CSV', async () => {
    const db = await createTestDb()
    const expense = createExpense(db, {
      expenseDate: '2026-03-09',
      supplier: 'Putzmarkt AG',
      category: 'Reinigungsmittel',
      description: 'Allzweckreiniger',
      netAmount: 40,
      vatRate: 8.1,
      currency: 'CHF',
      paymentMethod: 'Bank',
      notes: 'Barverkauf'
    })
    const receiptsDir = mkdtempSync(join(tmpdir(), 'openfaktura-receipts-'))
    const attached = attachExpenseReceipt(
      db,
      expense.id,
      { filename: 'beleg.pdf', dataBase64: Buffer.from('%PDF-test').toString('base64') },
      receiptsDir
    )
    expect(attached.receiptFilename).toBe('beleg.pdf')
    expect(resolveExpenseReceiptPath(attached, receiptsDir)).toContain('beleg.pdf')

    const csv = exportExpensesCsv(db, { query: 'Putzmarkt' })
    expect(csv).toContain('Putzmarkt AG')
    expect(csv).toContain('Reinigungsmittel')
    expect(csv).toContain('43,24')
    db.close()
  })
})
