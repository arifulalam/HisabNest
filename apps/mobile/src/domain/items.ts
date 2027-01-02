export type Item = { name: string; qtyMilli: number | null; unit: string | null; total: number };

export const itemsTotal = (items: Item[]) => items.reduce((sum, i) => sum + i.total, 0);

/** An itemized entry comes back as one row per item; show it once with the full amount. */
export function mergeRows<T extends { id: string; amount: number }>(rows: T[]): T[] {
  const byId = new Map<string, T>();
  for (const row of rows) {
    const seen = byId.get(row.id);
    byId.set(row.id, seen ? { ...seen, amount: seen.amount + row.amount } : row);
  }
  return [...byId.values()];
}

/** Limit after merging, so an entry is never cut off part-way through its items. */
export const latestEntries = <T extends { id: string; amount: number }>(rows: T[], count: number) => mergeRows(rows).slice(0, count);
