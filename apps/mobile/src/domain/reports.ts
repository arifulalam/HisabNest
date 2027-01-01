/** Totals per category for one month ('YYYY-MM'). Income is stored as negative, so it is flipped. */
export const REPORT_SQL = `
SELECT a.class AS kind, a.name, SUM(CASE a.class WHEN 'income' THEN -e.amount_minor ELSE e.amount_minor END) AS total
FROM entry e JOIN account a ON a.id=e.account_id JOIN txn t ON t.id=e.txn_id
WHERE t.status='posted' AND a.class IN ('income','expense') AND substr(t.txn_date,1,7)=?
GROUP BY a.id ORDER BY total DESC`;

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
