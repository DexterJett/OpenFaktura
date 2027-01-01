import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  watch,
  writeFileSync,
  type FSWatcher
} from 'node:fs'
import { basename, extname, join } from 'node:path'
import { t } from '../shared/i18n/translate'
import type { AppDatabase } from './db/database'
import { getSettings } from './db/settingsRepo'
import { importErrorMessage, importInvoiceFileContents, type InvoiceImportCreateResult } from './invoiceImport'

export const IMPORT_DONE_DIR = 'erledigt'
export const IMPORT_ERROR_DIR = 'fehler'
export const IMPORT_HISTORY_LIMIT = 10

const TEMP_EXTENSIONS = new Set(['.tmp', '.part', '.crdownload', '.download', '.filepart'])
const IMPORT_EXTENSIONS = new Set(['.json', '.csv'])
const STABLE_WAIT_MS = 250
const STABLE_CHECKS = 2
const DEBOUNCE_MS = 400
const POLL_MS = 2000

export type ImportHistoryStatus = 'success' | 'skipped' | 'error'

export interface ImportHistoryEntry {
  id: string
  fileName: string
  importedAt: string
  status: ImportHistoryStatus
  createdCount: number
  skippedCount: number
  invoiceIds: number[]
  invoiceNumbers: string[]
  message: string
}

export interface ImportFolderResult {
  fileName: string
  status: ImportHistoryStatus
  createdCount: number
  skippedCount: number
  invoiceIds: number[]
  invoiceNumbers: string[]
  message: string
}

export interface InvoiceImportController {
  start: () => void
  stop: () => void
  setEnabled: (enabled: boolean) => void
  processPending: () => Promise<ImportFolderResult[]>
  getHistory: () => ImportHistoryEntry[]
  getImportDir: () => string
}

function timestampStamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
}

export function ensureImportFolders(userDataPath: string): string {
  const importDir = join(userDataPath, 'import')
  mkdirSync(join(importDir, IMPORT_DONE_DIR), { recursive: true })
  mkdirSync(join(importDir, IMPORT_ERROR_DIR), { recursive: true })
  return importDir
}

function historyPath(userDataPath: string): string {
  return join(userDataPath, 'import-history.json')
}

export function readImportHistory(userDataPath: string): ImportHistoryEntry[] {
  const filePath = historyPath(userDataPath)
  if (!existsSync(filePath)) {
    return []
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8')) as ImportHistoryEntry[]
    return Array.isArray(parsed) ? parsed.slice(0, IMPORT_HISTORY_LIMIT) : []
  } catch {
    return []
  }
}

function writeImportHistory(userDataPath: string, entries: ImportHistoryEntry[]): void {
  writeFileSync(historyPath(userDataPath), JSON.stringify(entries.slice(0, IMPORT_HISTORY_LIMIT), null, 2), 'utf8')
}

function appendHistory(userDataPath: string, result: ImportFolderResult): ImportHistoryEntry[] {
  const entry: ImportHistoryEntry = {
    id: `${Date.now()}-${result.fileName}`,
    fileName: result.fileName,
    importedAt: new Date().toISOString(),
    status: result.status,
    createdCount: result.createdCount,
    skippedCount: result.skippedCount,
    invoiceIds: result.invoiceIds,
    invoiceNumbers: result.invoiceNumbers,
    message: result.message
  }
  const next = [entry, ...readImportHistory(userDataPath)].slice(0, IMPORT_HISTORY_LIMIT)
  writeImportHistory(userDataPath, next)
  return next
}

function isTempFile(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  if (lower.startsWith('.') || lower.startsWith('~$')) {
    return true
  }
  return TEMP_EXTENSIONS.has(extname(lower)) || lower.endsWith('.tmp.json') || lower.endsWith('.tmp.csv')
}

function isImportCandidate(fileName: string): boolean {
  if (isTempFile(fileName)) {
    return false
  }
  return IMPORT_EXTENSIONS.has(extname(fileName).toLowerCase())
}

function uniqueTargetPath(directory: string, fileName: string): string {
  const stamp = timestampStamp()
  const extension = extname(fileName)
  const base = basename(fileName, extension)
  let candidate = join(directory, `${stamp}-${fileName}`)
  let counter = 2
  while (existsSync(candidate) || existsSync(`${candidate}.txt`)) {
    candidate = join(directory, `${stamp}-${base}-${counter}${extension}`)
    counter += 1
  }
  return candidate
}

function moveFile(fromPath: string, toPath: string): void {
  try {
    renameSync(fromPath, toPath)
  } catch {
    writeFileSync(toPath, readFileSync(fromPath))
    unlinkSync(fromPath)
  }
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

export async function waitForStableFile(filePath: string): Promise<boolean> {
  let lastSize = -1
  let stable = 0
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (!existsSync(filePath)) {
      return false
    }
    let size = -1
    try {
      const stats = statSync(filePath)
      if (!stats.isFile()) {
        return false
      }
      size = stats.size
    } catch {
      return false
    }
    if (size === lastSize && size >= 0) {
      stable += 1
      if (stable >= STABLE_CHECKS) {
        return true
      }
    } else {
      stable = 0
      lastSize = size
    }
    await wait(STABLE_WAIT_MS)
  }
  return existsSync(filePath)
}

function listPendingFiles(importDir: string): string[] {
  if (!existsSync(importDir)) {
    return []
  }
  return readdirSync(importDir)
    .filter((name) => isImportCandidate(name))
    .map((name) => join(importDir, name))
    .filter((filePath) => {
      try {
        return statSync(filePath).isFile()
      } catch {
        return false
      }
    })
    .sort()
}

function summarizeResult(fileName: string, imported: InvoiceImportCreateResult): ImportFolderResult {
  const createdCount = imported.created.length
  const skippedCount = imported.skipped.length
  const invoiceIds = imported.created.map((invoice) => invoice.id)
  const invoiceNumbers = [
    ...imported.created.map((invoice) => invoice.invoiceNumber),
    ...imported.skipped.map((entry) => entry.invoiceNumber)
  ]
  if (createdCount === 0 && skippedCount > 0) {
    return {
      fileName,
      status: 'skipped',
      createdCount,
      skippedCount,
      invoiceIds,
      invoiceNumbers,
      message: t('import.historySkipped', { count: skippedCount, file: fileName })
    }
  }
  return {
    fileName,
    status: 'success',
    createdCount,
    skippedCount,
    invoiceIds,
    invoiceNumbers,
    message:
      createdCount === 1
        ? t('import.historyCreatedOne', { file: fileName })
        : t('import.historyCreatedMany', { count: createdCount, file: fileName })
  }
}

export async function processImportFile(
  db: AppDatabase,
  userDataPath: string,
  filePath: string
): Promise<ImportFolderResult | null> {
  const importDir = ensureImportFolders(userDataPath)
  const fileName = basename(filePath)
  if (!isImportCandidate(fileName) || !existsSync(filePath)) {
    return null
  }

  const stable = await waitForStableFile(filePath)
  if (!stable || !existsSync(filePath)) {
    return null
  }

  try {
    const contents = readFileSync(filePath, 'utf8')
    const imported = importInvoiceFileContents(db, fileName, contents)
    const target = uniqueTargetPath(join(importDir, IMPORT_DONE_DIR), fileName)
    moveFile(filePath, target)
    const result = summarizeResult(fileName, imported)
    appendHistory(userDataPath, result)
    return result
  } catch (error) {
    const message = importErrorMessage(error)
    const target = uniqueTargetPath(join(importDir, IMPORT_ERROR_DIR), fileName)
    if (existsSync(filePath)) {
      moveFile(filePath, target)
    }
    writeFileSync(`${target}.txt`, `${message}\n`, 'utf8')
    const result: ImportFolderResult = {
      fileName,
      status: 'error',
      createdCount: 0,
      skippedCount: 0,
      invoiceIds: [],
      invoiceNumbers: [],
      message
    }
    appendHistory(userDataPath, result)
    return result
  }
}

export async function processPendingImportFiles(
  db: AppDatabase,
  userDataPath: string
): Promise<ImportFolderResult[]> {
  const importDir = ensureImportFolders(userDataPath)
  const results: ImportFolderResult[] = []
  for (const filePath of listPendingFiles(importDir)) {
    const result = await processImportFile(db, userDataPath, filePath)
    if (result) {
      results.push(result)
    }
  }
  return results
}

export function startInvoiceImportController(options: {
  db: AppDatabase
  userDataPath: string
  isEnabled?: () => boolean
  onProcessed?: (results: ImportFolderResult[]) => void
}): InvoiceImportController {
  const importDir = ensureImportFolders(options.userDataPath)
  let watcher: FSWatcher | null = null
  let pollTimer: NodeJS.Timeout | null = null
  let debounceTimer: NodeJS.Timeout | null = null
  let running = false
  let queued = false
  let enabled = options.isEnabled ? options.isEnabled() : getSettings(options.db).importEnabled

  async function runCycle(): Promise<ImportFolderResult[]> {
    if (!enabled) {
      return []
    }
    if (running) {
      queued = true
      return []
    }
    running = true
    try {
      const results = await processPendingImportFiles(options.db, options.userDataPath)
      if (results.length) {
        options.onProcessed?.(results)
      }
      return results
    } finally {
      running = false
      if (queued) {
        queued = false
        schedule()
      }
    }
  }

  function schedule(): void {
    if (!enabled) {
      return
    }
    if (debounceTimer) {
      clearTimeout(debounceTimer)
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      void runCycle()
    }, DEBOUNCE_MS)
  }

  function startWatching(): void {
    if (watcher || !enabled) {
      return
    }
    try {
      watcher = watch(importDir, { persistent: true }, () => {
        schedule()
      })
      watcher.on('error', () => {
        watcher?.close()
        watcher = null
      })
    } catch {
      watcher = null
    }
    pollTimer = setInterval(() => {
      if (listPendingFiles(importDir).length) {
        schedule()
      }
    }, POLL_MS)
  }

  function stopWatching(): void {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
    watcher?.close()
    watcher = null
  }

  return {
    start() {
      enabled = options.isEnabled ? options.isEnabled() : getSettings(options.db).importEnabled
      ensureImportFolders(options.userDataPath)
      if (!enabled) {
        return
      }
      startWatching()
      void runCycle()
    },
    stop() {
      stopWatching()
    },
    setEnabled(next) {
      enabled = next
      if (enabled) {
        startWatching()
        void runCycle()
        return
      }
      stopWatching()
    },
    processPending() {
      return runCycle()
    },
    getHistory() {
      return readImportHistory(options.userDataPath)
    },
    getImportDir() {
      return importDir
    }
  }
}
