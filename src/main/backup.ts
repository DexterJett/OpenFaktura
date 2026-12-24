import { readFileSync, writeFileSync } from 'node:fs'
import type { BackupPayload } from '../shared/types'
import type { AppDatabase } from './db/database'
import { applyMigrations, CURRENT_SCHEMA_VERSION } from './db/migrations'

const TABLE_NAMES = ['settings', 'customers', 'catalog_items', 'schema_migrations'] as const

function dumpTable(db: AppDatabase, table: (typeof TABLE_NAMES)[number]): Array<Record<string, unknown>> {
  return db.all<Record<string, unknown>>(`SELECT * FROM ${table}`)
}

export function createBackupPayload(db: AppDatabase, appVersion: string): BackupPayload {
  return {
    format: 'openfaktura-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    appVersion,
    schemaVersion: db.schemaVersion() || CURRENT_SCHEMA_VERSION,
    tables: {
      settings: dumpTable(db, 'settings'),
      customers: dumpTable(db, 'customers'),
      catalog_items: dumpTable(db, 'catalog_items'),
      schema_migrations: dumpTable(db, 'schema_migrations')
    }
  }
}

export function exportBackupToFile(db: AppDatabase, filePath: string, appVersion: string): BackupPayload {
  const payload = createBackupPayload(db, appVersion)
  writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8')
  return payload
}

export function parseBackupPayload(raw: string): BackupPayload {
  const parsed = JSON.parse(raw) as Partial<BackupPayload>
  if (parsed.format !== 'openfaktura-backup' || parsed.version !== 1 || !parsed.tables) {
    throw new Error('Die Datei ist kein gültiges OpenFaktura-Backup.')
  }
  for (const table of TABLE_NAMES) {
    if (!Array.isArray(parsed.tables[table])) {
      throw new Error(`Im Backup fehlt die Tabelle ${table}.`)
    }
  }
  return parsed as BackupPayload
}

function insertRows(
  db: AppDatabase,
  table: (typeof TABLE_NAMES)[number],
  rows: Array<Record<string, unknown>>
): void {
  if (rows.length === 0) {
    return
  }
  const columns = Object.keys(rows[0])
  const placeholders = columns.map(() => '?').join(', ')
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`
  for (const row of rows) {
    db.run(
      sql,
      columns.map((column) => {
        const value = row[column]
        if (value === undefined || value === null) {
          return null
        }
        if (typeof value === 'number' || typeof value === 'string') {
          return value
        }
        return JSON.stringify(value)
      })
    )
  }
}

export function restoreBackupPayload(db: AppDatabase, payload: BackupPayload): void {
  db.transaction(() => {
    db.run('DELETE FROM catalog_items')
    db.run('DELETE FROM customers')
    db.run('DELETE FROM settings')
    db.run('DELETE FROM schema_migrations')
    insertRows(db, 'schema_migrations', payload.tables.schema_migrations)
    insertRows(db, 'settings', payload.tables.settings)
    insertRows(db, 'customers', payload.tables.customers)
    insertRows(db, 'catalog_items', payload.tables.catalog_items)
  })
  applyMigrations(db)
}

export function restoreBackupFromFile(db: AppDatabase, filePath: string): BackupPayload {
  const payload = parseBackupPayload(readFileSync(filePath, 'utf8'))
  restoreBackupPayload(db, payload)
  return payload
}
