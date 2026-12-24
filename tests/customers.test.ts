import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { AppDatabase } from '../src/main/db/database'
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer
} from '../src/main/db/customersRepo'
import { getSettings, saveSettings } from '../src/main/db/settingsRepo'
import { createTestDb } from './helpers'

const sample = {
  customerNumber: '',
  companyName: 'Alpenreinigung Anstalt',
  contactPerson: 'Sara Meier',
  email: 'sara@example.li',
  phone: '+423 000 00 00',
  billingStreet: 'Landstrasse 1',
  billingZip: '9490',
  billingCity: 'Vaduz',
  billingCountry: 'LI',
  siteStreet: 'Im alten Riet 12',
  siteZip: '9494',
  siteCity: 'Schaan',
  siteNotes: 'Schlüssel beim Hauswart',
  notes: 'Wöchentliche Unterhaltsreinigung'
}

describe('customers CRUD', () => {
  it('creates, searches, updates and deletes customers', async () => {
    const db = await createTestDb()
    const created = createCustomer(db, sample)

    expect(created.customerNumber).toBe('K-0001')
    expect(created.siteCity).toBe('Schaan')
    expect(getSettings(db).numberRanges.customers.nextNumber).toBe(2)

    const listed = listCustomers(db, 'Schaan')
    expect(listed).toHaveLength(1)
    expect(listed[0]?.companyName).toBe('Alpenreinigung Anstalt')

    const updated = updateCustomer(db, created.id, {
      ...sample,
      customerNumber: created.customerNumber,
      companyName: 'Alpenreinigung GmbH',
      siteNotes: 'Alarmcode im Büro'
    })
    expect(updated.companyName).toBe('Alpenreinigung GmbH')
    expect(getCustomer(db, created.id)?.siteNotes).toBe('Alarmcode im Büro')

    deleteCustomer(db, created.id)
    expect(listCustomers(db)).toHaveLength(0)
    db.close()
  })

  it('rejects customers without a name', async () => {
    const db = await createTestDb()
    expect(() => createCustomer(db, { ...sample, companyName: '  ' })).toThrow(/erforderlich/)
    db.close()
  })

  it('does not reuse a customer number after a stale settings save', async () => {
    const db = await createTestDb()
    createCustomer(db, sample)
    const stale = getSettings(db)
    saveSettings(db, {
      ...stale,
      numberRanges: {
        ...stale.numberRanges,
        customers: { ...stale.numberRanges.customers, nextNumber: 1 }
      }
    })

    const second = createCustomer(db, { ...sample, companyName: 'Zweiter Kunde' })
    expect(second.customerNumber).toBe('K-0002')
    expect(getSettings(db).numberRanges.customers.nextNumber).toBe(3)
    db.close()
  })

  it('creates customers against a persisted database file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'openfaktura-customers-'))
    const filePath = join(dir, 'openfaktura.db')
    const db = await AppDatabase.open(filePath)
    const created = createCustomer(db, sample)
    expect(created.customerNumber).toBe('K-0001')
    db.close()

    const reopened = await AppDatabase.open(filePath)
    const second = createCustomer(reopened, { ...sample, companyName: 'Datei Kunde' })
    expect(second.customerNumber).toBe('K-0002')
    expect(listCustomers(reopened)).toHaveLength(2)
    reopened.close()
  })
})
