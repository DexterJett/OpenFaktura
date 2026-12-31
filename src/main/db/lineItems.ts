import type { CatalogItemType, DocumentLineItemInput } from '../../shared/types'
import type { AppDatabase } from './database'
import { fail } from '../../shared/i18n/fail'

const ITEM_TYPES: CatalogItemType[] = ['service', 'product', 'text']

export function normalizeLineItems(items: DocumentLineItemInput[]): DocumentLineItemInput[] {
  if (!items.length) {
    fail('errors.lineItemsRequired')
  }

  return items.map((item, index) => {
    const description = item.description.trim()
    if (!description) {
      fail('errors.lineDescriptionRequired', { index: index + 1 })
    }
    if (!ITEM_TYPES.includes(item.itemType)) {
      fail('errors.lineTypeInvalid', { index: index + 1 })
    }
    const quantity = Number(item.quantity)
    const unitPrice = Number(item.unitPrice)
    const vatRate = Number(item.vatRate)
    if (!Number.isFinite(quantity) || quantity < 0) {
      fail('errors.lineQuantityInvalid', { index: index + 1 })
    }
    if (!Number.isFinite(unitPrice)) {
      fail('errors.linePriceInvalid', { index: index + 1 })
    }
    return {
      itemType: item.itemType,
      catalogItemId: item.catalogItemId && item.catalogItemId > 0 ? item.catalogItemId : null,
      description,
      quantity,
      unit: item.unit.trim(),
      unitPrice,
      vatRate: Number.isFinite(vatRate) ? vatRate : 0
    }
  })
}

export function replaceLineItems(
  db: AppDatabase,
  table: 'order_items' | 'invoice_items' | 'quote_items' | 'recurring_template_items',
  parentColumn: 'order_id' | 'invoice_id' | 'quote_id' | 'template_id',
  parentId: number,
  items: DocumentLineItemInput[]
): void {
  db.run(`DELETE FROM ${table} WHERE ${parentColumn} = ?`, [parentId])
  items.forEach((item, index) => {
    db.run(
      `INSERT INTO ${table} (
        ${parentColumn}, position, item_type, catalog_item_id, description, quantity, unit, unit_price, vat_rate
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        parentId,
        index + 1,
        item.itemType,
        item.catalogItemId,
        item.description,
        item.quantity,
        item.unit,
        item.unitPrice,
        item.vatRate
      ]
    )
  })
}
