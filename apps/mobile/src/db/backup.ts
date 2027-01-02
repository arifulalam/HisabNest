import { Backup, FORMAT, TABLES } from '../domain/backup';
import { budgetDb } from './budget';

// Budgets were added later, so older backup files may not contain them.
const ALL = [...TABLES, 'budget'];

export async function exportData(): Promise<string> {
  const db = await budgetDb();
  const tables: Backup['tables'] = {};
  await db.withExclusiveTransactionAsync(async tx => {
    for (const t of ALL) tables[t] = await tx.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${t}`);
  });
  const backup: Backup = { app: 'HisabNest', format: FORMAT, createdAt: new Date().toISOString(), tables };
  return JSON.stringify(backup);
}

/** Replaces everything on this phone. If any row fails, nothing changes. */
export async function importData(backup: Backup) {
  const db = await budgetDb();
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync('PRAGMA defer_foreign_keys = ON');
    for (const t of [...ALL].reverse()) await tx.runAsync(`DELETE FROM ${t}`);
    for (const t of ALL) {
      const known = (await tx.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map(c => c.name);
      for (const row of backup.tables[t] ?? []) {
        // Only column names that really exist are placed in the SQL.
        const cols = known.filter(c => c in row);
        await tx.runAsync(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
          cols.map(c => row[c] as string | number | null));
      }
    }
  });
}
