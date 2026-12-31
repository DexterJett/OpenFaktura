import { allocateNumber } from '../../shared/domain/numberRange'
import { fail } from '../../shared/i18n/fail'
import { parseCustomerDocumentLanguage } from '../../shared/i18n/locales'
import type { Customer, CustomerInput } from '../../shared/types'
import type { AppDatabase } from './database'
import { mapCustomer } from './mappers'
import { getSettings, saveSettings } from './settingsRepo'

function nowIso(): string {
  return new Date().toISOString()
}

function normalizeInput(input: CustomerInput): CustomerInput {
  const companyName = input.companyName.trim()
  if (!companyName) {
    fail('errors.customerNameRequired')
  }
  return {
    ...input,
    customerNumber: input.customerNumber.trim(),
    companyName,
    contactPerson: input.contactPerson.trim(),
    email: input.email.trim(),
    phone: input.phone.trim(),
    billingStreet: input.billingStreet.trim(),
    billingZip: input.billingZip.trim(),
    billingCity: input.billingCity.trim(),
    billingCountry: input.billingCountry.trim() || 'LI',
    siteStreet: input.siteStreet.trim(),
    siteZip: input.siteZip.trim(),
    siteCity: input.siteCity.trim(),
    siteNotes: input.siteNotes.trim(),
    notes: input.notes.trim(),
    documentLanguage: parseCustomerDocumentLanguage(input.documentLanguage)
  }
}

export function listCustomers(db: AppDatabase, query = ''): Customer[] {
  const trimmed = query.trim()
  if (!trimmed) {
    return db
      .all<Record<string, unknown>>(
        'SELECT * FROM customers ORDER BY company_name COLLATE NOCASE ASC, id ASC'
      )
      .map(mapCustomer)
  }

  const like = `%${trimmed}%`
  return db
    .all<Record<string, unknown>>(
      `SELECT * FROM customers
       WHERE customer_number LIKE ?
          OR company_name LIKE ?
          OR contact_person LIKE ?
          OR email LIKE ?
          OR phone LIKE ?
          OR billing_city LIKE ?
          OR site_city LIKE ?
          OR site_street LIKE ?
       ORDER BY company_name COLLATE NOCASE ASC, id ASC`,
      [like, like, like, like, like, like, like, like]
    )
    .map(mapCustomer)
}

export function getCustomer(db: AppDatabase, id: number): Customer | undefined {
  const row = db.get<Record<string, unknown>>('SELECT * FROM customers WHERE id = ?', [id])
  return row ? mapCustomer(row) : undefined
}

function customerNumberExists(db: AppDatabase, customerNumber: string): boolean {
  return Boolean(
    db.get<{ id: number }>('SELECT id FROM customers WHERE customer_number = ?', [customerNumber])
  )
}

function allocateUnusedCustomerNumber(db: AppDatabase): string {
  const settings = getSettings(db)
  let range = settings.numberRanges.customers
  let allocated = allocateNumber(range)

  while (customerNumberExists(db, allocated.value)) {
    range = allocated.nextRange
    allocated = allocateNumber(range)
  }

  saveSettings(db, {
    ...settings,
    numberRanges: {
      ...settings.numberRanges,
      customers: allocated.nextRange
    }
  })
  return allocated.value
}

export function createCustomer(db: AppDatabase, input: CustomerInput): Customer {
  const data = normalizeInput(input)

  return db.transaction(() => {
    const customerNumber = data.customerNumber || allocateUnusedCustomerNumber(db)
    if (data.customerNumber && customerNumberExists(db, customerNumber)) {
      fail('errors.customerNumberTaken', { number: customerNumber })
    }

    const timestamp = nowIso()
    db.run(
      `INSERT INTO customers (
        customer_number, company_name, contact_person, email, phone,
        billing_street, billing_zip, billing_city, billing_country,
        site_street, site_zip, site_city, site_notes, notes, document_language, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerNumber,
        data.companyName,
        data.contactPerson,
        data.email,
        data.phone,
        data.billingStreet,
        data.billingZip,
        data.billingCity,
        data.billingCountry,
        data.siteStreet,
        data.siteZip,
        data.siteCity,
        data.siteNotes,
        data.notes,
        data.documentLanguage ?? '',
        timestamp,
        timestamp
      ]
    )

    const created = db.get<Record<string, unknown>>(
      'SELECT * FROM customers WHERE customer_number = ?',
      [customerNumber]
    )
    if (!created) {
      fail('errors.customerSaveFailed')
    }
    return mapCustomer(created)
  })
}

export function updateCustomer(db: AppDatabase, id: number, input: CustomerInput): Customer {
  const existing = getCustomer(db, id)
  if (!existing) {
    fail('errors.customerNotFound')
  }
  const data = normalizeInput({
    ...input,
    customerNumber: input.customerNumber.trim() || existing.customerNumber
  })

  db.run(
    `UPDATE customers SET
      customer_number = ?, company_name = ?, contact_person = ?, email = ?, phone = ?,
      billing_street = ?, billing_zip = ?, billing_city = ?, billing_country = ?,
      site_street = ?, site_zip = ?, site_city = ?, site_notes = ?, notes = ?, document_language = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.customerNumber,
      data.companyName,
      data.contactPerson,
      data.email,
      data.phone,
      data.billingStreet,
      data.billingZip,
      data.billingCity,
      data.billingCountry,
      data.siteStreet,
      data.siteZip,
      data.siteCity,
      data.siteNotes,
      data.notes,
      data.documentLanguage ?? '',
      nowIso(),
      id
    ]
  )
  db.persist()
  const updated = getCustomer(db, id)
  if (!updated) {
    fail('errors.customerUpdateFailed')
  }
  return updated
}

export function deleteCustomer(db: AppDatabase, id: number): void {
  const existing = getCustomer(db, id)
  if (!existing) {
    fail('errors.customerNotFound')
  }
  const orders = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM orders WHERE customer_id = ?', [id])
  const invoices = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM invoices WHERE customer_id = ?', [id])
  const quotes = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM quotes WHERE customer_id = ?', [id])
  const recurring = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM recurring_templates WHERE customer_id = ?',
    [id]
  )
  const timeEntries = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM time_entries WHERE customer_id = ?',
    [id]
  )
  const workReports = db.get<{ count: number }>(
    'SELECT COUNT(*) AS count FROM work_reports WHERE customer_id = ?',
    [id]
  )
  if (
    Number(orders?.count ?? 0) > 0 ||
    Number(invoices?.count ?? 0) > 0 ||
    Number(quotes?.count ?? 0) > 0 ||
    Number(recurring?.count ?? 0) > 0 ||
    Number(timeEntries?.count ?? 0) > 0 ||
    Number(workReports?.count ?? 0) > 0
  ) {
    fail('errors.customerHasDocuments')
  }
  db.run('DELETE FROM customers WHERE id = ?', [id])
  db.persist()
}

export function countCustomers(db: AppDatabase): number {
  const row = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM customers')
  return Number(row?.count ?? 0)
}
