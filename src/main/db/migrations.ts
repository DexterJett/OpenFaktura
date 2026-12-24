import { DEFAULT_SETTINGS } from '../../shared/defaults'
import type { AppDatabase } from './database'

export const CURRENT_SCHEMA_VERSION = 1

interface Migration {
  version: number
  name: string
  up: (db: AppDatabase) => void
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          payload TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS customers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          customer_number TEXT NOT NULL UNIQUE,
          company_name TEXT NOT NULL,
          contact_person TEXT NOT NULL DEFAULT '',
          email TEXT NOT NULL DEFAULT '',
          phone TEXT NOT NULL DEFAULT '',
          billing_street TEXT NOT NULL DEFAULT '',
          billing_zip TEXT NOT NULL DEFAULT '',
          billing_city TEXT NOT NULL DEFAULT '',
          billing_country TEXT NOT NULL DEFAULT 'LI',
          site_street TEXT NOT NULL DEFAULT '',
          site_zip TEXT NOT NULL DEFAULT '',
          site_city TEXT NOT NULL DEFAULT '',
          site_notes TEXT NOT NULL DEFAULT '',
          notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS catalog_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          item_type TEXT NOT NULL CHECK (item_type IN ('service', 'product', 'text')),
          sku TEXT NOT NULL DEFAULT '',
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          unit TEXT NOT NULL DEFAULT '',
          default_unit_price REAL NOT NULL DEFAULT 0,
          default_vat_rate REAL NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_customers_name ON customers (company_name);
        CREATE INDEX IF NOT EXISTS idx_customers_number ON customers (customer_number);
        CREATE INDEX IF NOT EXISTS idx_catalog_name ON catalog_items (name);
        CREATE INDEX IF NOT EXISTS idx_catalog_type ON catalog_items (item_type);
      `)

      const existing = db.get<{ id: number }>('SELECT id FROM settings WHERE id = 1')
      if (!existing) {
        db.run('INSERT INTO settings (id, payload, updated_at) VALUES (1, ?, ?)', [
          JSON.stringify(DEFAULT_SETTINGS),
          new Date().toISOString()
        ])
      }
    }
  }
]

export function getSchemaVersion(db: AppDatabase): number {
  const table = db.get<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'"
  )
  if (!table) {
    return 0
  }
  const row = db.get<{ version: number }>('SELECT MAX(version) AS version FROM schema_migrations')
  return row?.version ?? 0
}

export function applyMigrations(db: AppDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `)

  const applied = new Set(
    db.all<{ version: number }>('SELECT version FROM schema_migrations').map((row) => row.version)
  )

  for (const migration of migrations) {
    if (applied.has(migration.version)) {
      continue
    }
    db.transaction(() => {
      migration.up(db)
      db.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [
        migration.version,
        migration.name,
        new Date().toISOString()
      ])
    })
  }
}

export function listAppliedMigrations(db: AppDatabase): Array<{ version: number; name: string }> {
  return db.all<{ version: number; name: string }>(
    'SELECT version, name FROM schema_migrations ORDER BY version ASC'
  )
}
