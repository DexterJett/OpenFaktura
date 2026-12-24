import { allocateNumber } from '../../shared/domain/numberRange'
import type { NumberRangeKey } from '../../shared/types'
import type { AppDatabase } from './database'
import { getSettings, saveSettings } from './settingsRepo'

function numberExists(db: AppDatabase, table: string, column: string, value: string): boolean {
  return Boolean(db.get<{ id: number }>(`SELECT id FROM ${table} WHERE ${column} = ?`, [value]))
}

export function allocateUniqueNumber(
  db: AppDatabase,
  rangeKey: NumberRangeKey,
  table: string,
  column: string
): string {
  const settings = getSettings(db)
  let range = settings.numberRanges[rangeKey]
  let allocated = allocateNumber(range)

  while (numberExists(db, table, column, allocated.value)) {
    range = allocated.nextRange
    allocated = allocateNumber(range)
  }

  saveSettings(db, {
    ...settings,
    numberRanges: {
      ...settings.numberRanges,
      [rangeKey]: allocated.nextRange
    }
  })
  return allocated.value
}
