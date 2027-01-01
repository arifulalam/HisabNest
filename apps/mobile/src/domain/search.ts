export type Found = { id: string; type: string; date: string; category: string; account: string; amount: number };
export type FoundItem = { txnId: string; name: string; qtyMilli: number | null; unit: string | null; total: number };

/** Matches category, account, date, amount or item name. Items that matched are returned with their entry. */
export function search<T extends Found>(rows: T[], items: FoundItem[], query: string, type: string) {
  const q = query.trim().toLowerCase();
  return rows.filter(r => type === 'all' || r.type === type).flatMap(row => {
    const hits = q ? items.filter(i => i.txnId === row.id && i.name.toLowerCase().includes(q)) : [];
    const match = !q || hits.length > 0 ||
      [row.category, row.account, row.date, String(row.amount / 100)].some(v => v.toLowerCase().includes(q));
    return match ? [{ row, hits }] : [];
  });
}
