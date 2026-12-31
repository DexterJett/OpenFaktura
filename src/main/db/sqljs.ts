import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { fail } from '../../shared/i18n/fail'

let sqlModule: Promise<SqlJsStatic> | null = null

function firstExistingDist(candidates: string[]): string | undefined {
  return candidates.find((dir) => existsSync(join(dir, 'sql-wasm.wasm')))
}

export function resolveSqlJsDistDir(): string {
  const fromCwd = firstExistingDist([join(process.cwd(), 'node_modules', 'sql.js', 'dist')])
  if (fromCwd) {
    return fromCwd
  }

  if (process.resourcesPath) {
    const packaged = firstExistingDist([
      join(process.resourcesPath, 'sqljs'),
      join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist'),
      join(process.resourcesPath, 'app', 'node_modules', 'sql.js', 'dist')
    ])
    if (packaged) {
      return packaged
    }
  }

  const fromModule = firstExistingDist([
    join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'node_modules', 'sql.js', 'dist'),
    join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'node_modules', 'sql.js', 'dist')
  ])
  if (fromModule) {
    return fromModule
  }

  fail('errors.sqlWasmMissing')
}

export function loadSqlJs(): Promise<SqlJsStatic> {
  if (!sqlModule) {
    const distDir = resolveSqlJsDistDir()
    sqlModule = initSqlJs({
      locateFile: (file) => join(distDir, file)
    })
  }
  return sqlModule
}
