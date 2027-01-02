import * as SQLite from 'expo-sqlite';

/** One monthly limit per spending category. */
export async function budgetDb() {
  const db = await SQLite.openDatabaseAsync('hisabnest.db');
  await db.execAsync('CREATE TABLE IF NOT EXISTS budget (account_id TEXT PRIMARY KEY, limit_minor INTEGER NOT NULL CHECK (limit_minor > 0))');
  return db;
}
