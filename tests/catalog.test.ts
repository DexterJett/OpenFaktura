import { describe, expect, it } from 'vitest'
import {
  createCatalogItem,
  deleteCatalogItem,
  listCatalogItems,
  updateCatalogItem
} from '../src/main/db/catalogRepo'
import { createTestDb } from './helpers'

describe('catalog CRUD', () => {
  it('creates, filters, updates and deletes catalog items', async () => {
    const db = await createTestDb()
    const service = createCatalogItem(db, {
      itemType: 'service',
      sku: 'RL-STD',
      name: 'Unterhaltsreinigung',
      description: 'Stundenansatz',
      unit: 'Std.',
      defaultUnitPrice: 48,
      defaultVatRate: 8.1
    })
    createCatalogItem(db, {
      itemType: 'product',
      sku: 'MAT-01',
      name: 'Reinigungsmittel',
      description: '',
      unit: 'Stk.',
      defaultUnitPrice: 12.5,
      defaultVatRate: 8.1
    })
    createCatalogItem(db, {
      itemType: 'text',
      sku: '',
      name: 'Hinweis Schlüssel',
      description: 'Bitte Schlüssel bereitstellen.',
      unit: '',
      defaultUnitPrice: 0,
      defaultVatRate: 0
    })

    expect(listCatalogItems(db, '', 'service')).toHaveLength(1)
    expect(listCatalogItems(db, 'Reinigungsmittel')[0]?.sku).toBe('MAT-01')

    const updated = updateCatalogItem(db, service.id, {
      itemType: 'service',
      sku: 'RL-STD',
      name: 'Unterhaltsreinigung Büro',
      description: 'Stundenansatz',
      unit: 'Std.',
      defaultUnitPrice: 52,
      defaultVatRate: 8.1
    })
    expect(updated.defaultUnitPrice).toBe(52)

    deleteCatalogItem(db, service.id)
    expect(listCatalogItems(db)).toHaveLength(2)
    db.close()
  })
})
