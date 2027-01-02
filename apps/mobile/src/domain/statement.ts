/** Every movement of one account, oldest first. Positive is money in, negative is money out. */
export const STATEMENT_SQL = `
SELECT t.id, t.txn_date AS date, t.type, t.memo AS note, e.amount_minor AS amount,
  (SELECT group_concat(a.name, ', ') FROM entry o JOIN account a ON a.id=o.account_id WHERE o.txn_id=t.id AND o.account_id<>e.account_id) AS other
FROM entry e JOIN txn t ON t.id=e.txn_id
WHERE e.account_id=? AND t.status='posted'
ORDER BY t.txn_date, t.occurred_at`;

/** Balance before the range, totals inside it, and balance at the end of it. */
export function statement<T extends { date: string; amount: number }>(all: T[], from: string, to: string) {
  const before = all.filter(r => r.date < from).reduce((s, r) => s + r.amount, 0);
  const rows = all.filter(r => r.date >= from && r.date <= to);
  const moneyIn = rows.reduce((s, r) => s + Math.max(0, r.amount), 0);
  const moneyOut = rows.reduce((s, r) => s - Math.min(0, r.amount), 0);
  return { before, rows, moneyIn, moneyOut, after: before + moneyIn - moneyOut };
}
