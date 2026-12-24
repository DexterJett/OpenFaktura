import { AppDatabase } from '../src/main/db/database'

export async function createTestDb(): Promise<AppDatabase> {
  return AppDatabase.open(null)
}
