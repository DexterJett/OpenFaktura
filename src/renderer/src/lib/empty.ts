import type { CatalogItemInput, CustomerInput } from '@shared/types'

export const emptyCustomer = (): CustomerInput => ({
  customerNumber: '',
  companyName: '',
  contactPerson: '',
  email: '',
  phone: '',
  billingStreet: '',
  billingZip: '',
  billingCity: '',
  billingCountry: 'LI',
  siteStreet: '',
  siteZip: '',
  siteCity: '',
  siteNotes: '',
  notes: '',
  documentLanguage: ''
})

export const emptyCatalogItem = (vatRate = 8.1): CatalogItemInput => ({
  itemType: 'service',
  sku: '',
  name: '',
  description: '',
  unit: 'Std.',
  defaultUnitPrice: 0,
  defaultVatRate: vatRate
})
