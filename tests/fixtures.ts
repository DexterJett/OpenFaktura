import type { CustomerInput } from '../src/shared/types'
import type { AppDatabase } from '../src/main/db/database'
import { createCustomer } from '../src/main/db/customersRepo'
import { getSettings, saveSettings } from '../src/main/db/settingsRepo'

export const sampleCustomer: CustomerInput = {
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

export function seedCustomer(db: AppDatabase) {
  return createCustomer(db, sampleCustomer)
}

export function seedCompanyForPdf(db: AppDatabase, qrBill: boolean): void {
  const settings = getSettings(db)
  saveSettings(db, {
    ...settings,
    company: {
      ...settings.company,
      companyName: 'Reinigung Real',
      street: 'Landstrasse 10',
      zip: '9490',
      city: 'Vaduz',
      country: 'LI',
      email: 'info@example.li',
      vatNumber: '12345'
    },
    bank: {
      ...settings.bank,
      accountHolder: 'Reinigung Real',
      bankName: 'Liechtensteinische Landesbank',
      iban: 'LI21088100002324013AA',
      qrIban: '',
      bic: 'LILALI2X'
    },
    features: {
      ...settings.features,
      qr_bill: qrBill
    }
  })
}
