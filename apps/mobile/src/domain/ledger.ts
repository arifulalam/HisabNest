export type Entry = { accountId: string; amountMinor: number };

/** "1,250.5" or "১২৫০" -> paisa. Returns null if invalid or zero. No floating point. */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6)).replace(/[,\s]/g, '');
  const m = /^(\d{1,12})(?:\.(\d{0,2}))?$/.exec(t);
  if (!m) return null;
  const v = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return v > 0 ? v : null;
}

/** Debit is positive, credit negative; every posting sums to zero. */
export function post(type: 'expense' | 'income', moneyId: string, categoryId: string, amount: number): Entry[] {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid amount');
  if (moneyId === categoryId) throw new Error('Accounts must differ');
  const sign = type === 'expense' ? 1 : -1;
  return [
    { accountId: categoryId, amountMinor: sign * amount },
    { accountId: moneyId, amountMinor: -sign * amount },
  ];
}

export function formatTaka(minor: number): string {
  const a = Math.abs(minor);
  const whole = String(Math.floor(a / 100));
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = head ? `${head},${whole.slice(-3)}` : whole;
  return `${minor < 0 ? '−' : ''}৳${grouped}.${String(a % 100).padStart(2, '0')}`;
}

/** Destination receives the amount; the source also pays any fee, booked as a charge. */
export function transfer(fromId: string, toId: string, amount: number, fee = 0, feeId = ''): Entry[] {
  if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(fee) || fee < 0) throw new Error('Invalid amount');
  if (fromId === toId) throw new Error('Choose two different accounts');
  if (fee && !feeId) throw new Error('Missing charges category');
  const entries = [{ accountId: toId, amountMinor: amount }, { accountId: fromId, amountMinor: -(amount + fee) }];
  return fee ? [...entries, { accountId: feeId, amountMinor: fee }] : entries;
}
