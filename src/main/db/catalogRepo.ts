import type { CatalogItem, CatalogItemInput, CatalogItemType } from '../../shared/types'
import type { AppDatabase } from './database'
import { mapCatalogItem } from './mappers'

const ITEM_TYPES: CatalogItemType[] = ['service', 'product', 'text']

function nowIso(): string {
  return new Date().toISOString()
}

function normalizeInput(input: CatalogItemInput): CatalogItemInput {
  const name = input.name.trim()
  if (!name) {
    throw new Error('Bezeichnung ist erforderlich.')
  }
  if (!ITEM_TYPES.includes(input.itemType)) {
    throw new Error('Ungültiger Katalogtyp.')
  }
  return {
    ...input,
    sku: input.sku.trim(),
    name,
    description: input.description.trim(),
    unit: input.unit.trim(),
    defaultUnitPrice: Number.isFinite(input.defaultUnitPrice) ? input.defaultUnitPrice : 0,
    defaultVatRate: Number.isFinite(input.defaultVatRate) ? input.defaultVatRate : 0
  }
}

export function listCatalogItems(
  db: AppDatabase,
  query = '',
  itemType?: CatalogItemType | ''
): CatalogItem[] {
  const clauses: string[] = []
  const params: Array<string> = []

  if (query.trim()) {
    const like = `%${query.trim()}%`
    clauses.push('(name LIKE ? OR sku LIKE ? OR description LIKE ? OR unit LIKE ?)')
    params.push(like, like, like, like)
  }
  if (itemType) {
    clauses.push('item_type = ?')
    params.push(itemType)
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  return db
    .all<Record<string, unknown>>(
      `SELECT * FROM catalog_items ${where} ORDER BY name COLLATE NOCASE ASC, id ASC`,
      params
    )
    .map(mapCatalogItem)
}

export function getCatalogItem(db: AppDatabase, id: number): CatalogItem | undefined {
  const row = db.get<Record<string, unknown>>('SELECT * FROM catalog_items WHERE id = ?', [id])
  return row ? mapCatalogItem(row) : undefined
}

export function createCatalogItem(db: AppDatabase, input: CatalogItemInput): CatalogItem {
  const data = normalizeInput(input)
  const timestamp = nowIso()
  db.run(
    `INSERT INTO catalog_items (
      item_type, sku, name, description, unit, default_unit_price, default_vat_rate, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.itemType,
      data.sku,
      data.name,
      data.description,
      data.unit,
      data.defaultUnitPrice,
      data.defaultVatRate,
      timestamp,
      timestamp
    ]
  )
  db.persist()
  const created = db.get<Record<string, unknown>>(
    'SELECT * FROM catalog_items ORDER BY id DESC LIMIT 1'
  )
  if (!created) {
    throw new Error('Katalogeintrag konnte nicht gespeichert werden.')
  }
  return mapCatalogItem(created)
}

export function updateCatalogItem(
  db: AppDatabase,
  id: number,
  input: CatalogItemInput
): CatalogItem {
  if (!getCatalogItem(db, id)) {
    throw new Error('Katalogeintrag wurde nicht gefunden.')
  }
  const data = normalizeInput(input)
  db.run(
    `UPDATE catalog_items SET
      item_type = ?, sku = ?, name = ?, description = ?, unit = ?,
      default_unit_price = ?, default_vat_rate = ?, updated_at = ?
     WHERE id = ?`,
    [
      data.itemType,
      data.sku,
      data.name,
      data.description,
      data.unit,
      data.defaultUnitPrice,
      data.defaultVatRate,
      nowIso(),
      id
    ]
  )
  db.persist()
  const updated = getCatalogItem(db, id)
  if (!updated) {
    throw new Error('Katalogeintrag konnte nicht aktualisiert werden.')
  }
  return updated
}

export function deleteCatalogItem(db: AppDatabase, id: number): void {
  if (!getCatalogItem(db, id)) {
    throw new Error('Katalogeintrag wurde nicht gefunden.')
  }
  db.run('DELETE FROM catalog_items WHERE id = ?', [id])
  db.persist()
}

export function countCatalogItems(db: AppDatabase): number {
  const row = db.get<{ count: number }>('SELECT COUNT(*) AS count FROM catalog_items')
  return Number(row?.count ?? 0)
}
