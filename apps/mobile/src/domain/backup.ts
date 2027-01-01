/** Tables in an order that is safe to insert. Cloud connection settings are never backed up. */
export const TABLES = ['book', 'payee', 'account', 'account_detail', 'txn', 'txn_line', 'entry', 'tag', 'txn_tag', 'line_tag', 'loan', 'attachment', 'audit_event'];
export const FORMAT = 1;

export type Backup = { app: 'HisabNest'; format: number; createdAt: string; tables: Record<string, Record<string, unknown>[]> };

/** Reads a backup file and refuses anything damaged, unbalanced or from a newer app. */
export function parseBackup(text: string): Backup {
  const data = JSON.parse(text) as Backup;
  if (data?.app !== 'HisabNest' || !data.tables) throw new Error('This is not a HisabNest backup.');
  if (data.format > FORMAT) throw new Error('This backup is from a newer version. Please update the app.');
  if (!TABLES.every(t => Array.isArray(data.tables[t])) || !data.tables.book.length) throw new Error('This backup is incomplete.');
  const sums = new Map<unknown, number>();
  for (const e of data.tables.entry) sums.set(e.txn_id, (sums.get(e.txn_id) ?? 0) + Number(e.amount_minor));
  if ([...sums.values()].some(v => v !== 0)) throw new Error('This backup is damaged: amounts do not balance.');
  return data;
}
