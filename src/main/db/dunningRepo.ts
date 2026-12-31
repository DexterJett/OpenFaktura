import { addDaysIso, daysBetweenIso, isIsoDate, todayIsoDate } from '../../shared/domain/dates'
import { dunningLevelSettings, nextDunningLevel } from '../../shared/domain/dunning'
import { roundMoney } from '../../shared/domain/money'
import type {
  DunningCandidate,
  DunningLevel,
  DunningNotice,
  DunningNoticeInput
} from '../../shared/types'
import type { AppDatabase } from './database'
import { getInvoice, refreshOverdueInvoices } from './invoicesRepo'
import { mapDunningNotice } from './mappers'
import { getSettings } from './settingsRepo'
import { fail } from '../../shared/i18n/fail'

function nowIso(): string {
  return new Date().toISOString()
}

const NOTICE_SELECT = `
  SELECT dunning_notices.*, invoices.invoice_number AS invoice_number
  FROM dunning_notices
  JOIN invoices ON invoices.id = dunning_notices.invoice_id
`

export function listDunningNotices(db: AppDatabase, invoiceId?: number): DunningNotice[] {
  if (invoiceId) {
    return db
      .all<Record<string, unknown>>(
        `${NOTICE_SELECT} WHERE dunning_notices.invoice_id = ? ORDER BY dunning_notices.level ASC, dunning_notices.id ASC`,
        [invoiceId]
      )
      .map(mapDunningNotice)
  }
  return db
    .all<Record<string, unknown>>(
      `${NOTICE_SELECT} ORDER BY dunning_notices.notice_date DESC, dunning_notices.id DESC`
    )
    .map(mapDunningNotice)
}

export function getDunningNotice(db: AppDatabase, id: number): DunningNotice | undefined {
  const row = db.get<Record<string, unknown>>(`${NOTICE_SELECT} WHERE dunning_notices.id = ?`, [id])
  return row ? mapDunningNotice(row) : undefined
}

function currentLevelFor(db: AppDatabase, invoiceId: number): number {
  const row = db.get<{ level: number }>(
    'SELECT MAX(level) AS level FROM dunning_notices WHERE invoice_id = ?',
    [invoiceId]
  )
  return Number(row?.level ?? 0)
}

function lastNoticeDateFor(db: AppDatabase, invoiceId: number): string {
  const row = db.get<{ notice_date: string }>(
    'SELECT notice_date FROM dunning_notices WHERE invoice_id = ? ORDER BY level DESC, id DESC LIMIT 1',
    [invoiceId]
  )
  return row?.notice_date ?? ''
}

export function listDunningCandidates(db: AppDatabase, today: string = todayIsoDate()): DunningCandidate[] {
  refreshOverdueInvoices(db, today)
  const invoices = db.all<Record<string, unknown>>(
    `SELECT invoices.*, customers.company_name AS customer_name
     FROM invoices
     JOIN customers ON customers.id = invoices.customer_id
     WHERE invoices.document_type != 'credit_note'
       AND invoices.status IN ('open', 'overdue')
       AND invoices.due_date != ''
       AND invoices.due_date < ?
     ORDER BY invoices.due_date ASC, invoices.id ASC`,
    [today]
  )

  return invoices.map((row) => {
    const invoiceId = Number(row.id)
    const currentLevel = currentLevelFor(db, invoiceId)
    const dueDate = String(row.due_date ?? '')
    return {
      invoiceId,
      invoiceNumber: String(row.invoice_number ?? ''),
      customerId: Number(row.customer_id),
      customerName: String(row.customer_name ?? ''),
      billingName: String(row.billing_name ?? ''),
      issueDate: String(row.issue_date ?? ''),
      dueDate,
      daysOverdue: Math.max(0, daysBetweenIso(dueDate, today)),
      currentLevel,
      nextLevel: nextDunningLevel(currentLevel),
      lastNoticeDate: lastNoticeDateFor(db, invoiceId),
      openAmount: Number(row.grand_total ?? 0),
      currency: row.currency as DunningCandidate['currency'],
      status: 'overdue'
    }
  })
}

export function countDunningNeeded(db: AppDatabase, today: string = todayIsoDate()): number {
  return listDunningCandidates(db, today).filter((candidate) => candidate.nextLevel !== null).length
}

export function createDunningNotice(db: AppDatabase, input: DunningNoticeInput): DunningNotice {
  refreshOverdueInvoices(db)
  const invoice = getInvoice(db, input.invoiceId)
  if (!invoice) {
    fail('errors.invoiceNotFound')
  }
  if (invoice.documentType === 'credit_note') {
    fail('errors.dunningCreditNote')
  }
  if (invoice.status !== 'open' && invoice.status !== 'overdue') {
    fail('errors.dunningOnlyOpen')
  }
  const today = todayIsoDate()
  if (!invoice.dueDate || invoice.dueDate >= today) {
    fail('errors.invoiceNotOverdue')
  }

  const currentLevel = currentLevelFor(db, invoice.id)
  const nextLevel = nextDunningLevel(currentLevel)
  if (!nextLevel) {
    fail('errors.dunningMaxLevel')
  }

  const settings = getSettings(db)
  const defaults = dunningLevelSettings(settings.dunning, nextLevel)
  const noticeDate = (input.noticeDate ?? '').trim() || today
  if (!isIsoDate(noticeDate)) {
    fail('errors.noticeDateInvalid')
  }
  const dueDate = (input.dueDate ?? '').trim() || addDaysIso(noticeDate, defaults.graceDays || 10)
  if (!isIsoDate(dueDate)) {
    fail('errors.newDueDateInvalid')
  }
  const feeAmount = input.feeAmount == null ? defaults.feeAmount : Number(input.feeAmount)
  if (!Number.isFinite(feeAmount) || feeAmount < 0) {
    fail('errors.dunningFeeInvalid')
  }
  const roundedFee = roundMoney(feeAmount, invoice.currency, settings.bank.roundFiveRappen)
  const totalDue = roundMoney(
    invoice.grandTotal + roundedFee,
    invoice.currency,
    settings.bank.roundFiveRappen
  )

  db.run(
    `INSERT INTO dunning_notices (
      invoice_id, level, notice_date, due_date, fee_amount, total_due, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [invoice.id, nextLevel, noticeDate, dueDate, roundedFee, totalDue, (input.notes ?? '').trim(), nowIso()]
  )
  db.persist()
  const created = db.get<{ id: number }>('SELECT MAX(id) AS id FROM dunning_notices')
  const notice = created ? getDunningNotice(db, created.id) : undefined
  if (!notice) {
    fail('errors.dunningSaveFailed')
  }
  return notice
}

export function previewNextDunning(
  db: AppDatabase,
  invoiceId: number
): { level: DunningLevel; feeAmount: number; dueDate: string } {
  const invoice = getInvoice(db, invoiceId)
  if (!invoice) {
    fail('errors.invoiceNotFound')
  }
  const nextLevel = nextDunningLevel(currentLevelFor(db, invoiceId))
  if (!nextLevel) {
    fail('errors.dunningMaxLevel')
  }
  const settings = getSettings(db)
  const defaults = dunningLevelSettings(settings.dunning, nextLevel)
  const noticeDate = todayIsoDate()
  return {
    level: nextLevel,
    feeAmount: defaults.feeAmount,
    dueDate: addDaysIso(noticeDate, defaults.graceDays || 10)
  }
}
