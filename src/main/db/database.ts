import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Database as SqlJsDatabase, SqlJsStatic } from 'sql.js'
import { loadSqlJs } from './sqljs'
import { applyMigrations, getSchemaVersion } from './migrations'

export type SqlValue = string | number | null | Uint8Array
export type SqlParams = SqlValue[] | Record<string, SqlValue>

export class AppDatabase {
  private transactionDepth = 0

  private constructor(
    private readonly SQL: SqlJsStatic,
    private db: SqlJsDatabase,
    private readonly filePath: string | null
  ) {}

  static async open(filePath: string | null = null): Promise<AppDatabase> {
    const SQL = await loadSqlJs()
    let db: SqlJsDatabase

    if (filePath && existsSync(filePath)) {
      db = new SQL.Database(readFileSync(filePath))
    } else {
      db = new SQL.Database()
    }

    const appDb = new AppDatabase(SQL, db, filePath)
    appDb.exec('PRAGMA foreign_keys = ON')
    applyMigrations(appDb)
    appDb.persist()
    return appDb
  }

  exec(sql: string): void {
    this.db.exec(sql)
  }

  run(sql: string, params: SqlParams = []): void {
    this.db.run(sql, params)
  }

  get<T extends Record<string, unknown>>(sql: string, params: SqlParams = []): T | undefined {
    const stmt = this.db.prepare(sql)
    try {
      stmt.bind(params)
      if (!stmt.step()) {
        return undefined
      }
      return stmt.getAsObject() as T
    } finally {
      stmt.free()
    }
  }

  all<T extends Record<string, unknown>>(sql: string, params: SqlParams = []): T[] {
    const stmt = this.db.prepare(sql)
    const rows: T[] = []
    try {
      stmt.bind(params)
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T)
      }
      return rows
    } finally {
      stmt.free()
    }
  }

  transaction<T>(fn: () => T): T {
    const nested = this.transactionDepth > 0
    const savepoint = `sp_${this.transactionDepth}`
    this.run(nested ? `SAVEPOINT ${savepoint}` : 'BEGIN')
    this.transactionDepth += 1
    try {
      const result = fn()
      this.run(nested ? `RELEASE SAVEPOINT ${savepoint}` : 'COMMIT')
      this.transactionDepth -= 1
      this.persist()
      return result
    } catch (error) {
      this.transactionDepth = Math.max(0, this.transactionDepth - 1)
      try {
        if (nested) {
          this.run(`ROLLBACK TO SAVEPOINT ${savepoint}`)
          this.run(`RELEASE SAVEPOINT ${savepoint}`)
        } else {
          this.run('ROLLBACK')
        }
      } catch {
        // The transaction may already be closed if COMMIT succeeded and persist failed.
      }
      throw error
    }
  }

  persist(): void {
    if (!this.filePath || this.transactionDepth > 0) {
      return
    }
    mkdirSync(dirname(this.filePath), { recursive: true })
    writeFileSync(this.filePath, Buffer.from(this.db.export()))
  }

  schemaVersion(): number {
    return getSchemaVersion(this)
  }

  replaceFromExport(bytes: Uint8Array): void {
    this.db.close()
    this.db = new this.SQL.Database(bytes)
    this.exec('PRAGMA foreign_keys = ON')
    applyMigrations(this)
    this.persist()
  }

  close(): void {
    this.persist()
    this.db.close()
  }
}
