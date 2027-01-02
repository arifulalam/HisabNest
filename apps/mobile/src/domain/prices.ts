export type Purchase = { name: string; unit: string | null; unitPrice: number | null; total: number; date: string };
export type ItemPrice = { name: string; unit: string | null; history: { date: string; price: number }[]; change: number };

/** Groups purchases by item and unit. Input is newest first; change compares the last two prices. */
export function priceHistory(purchases: Purchase[]): ItemPrice[] {
  const groups = new Map<string, ItemPrice>();
  for (const p of purchases) {
    const key = `${p.name.trim().toLowerCase()}|${p.unit ?? ''}`;
    const group = groups.get(key) ?? { name: p.name.trim(), unit: p.unit, history: [], change: 0 };
    group.history.push({ date: p.date, price: p.unitPrice ?? p.total });
    groups.set(key, group);
  }
  return [...groups.values()].map(g => ({ ...g, change: g.history.length > 1 ? g.history[0].price - g.history[1].price : 0 }));
}
