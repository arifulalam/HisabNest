/** Money given to a person raises their balance; money received lowers it. Positive means they owe you. */
export function loanEntries(direction: 'gave' | 'received', personId: string, walletId: string, amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Invalid amount');
  const sign = direction === 'gave' ? 1 : -1;
  return [
    { accountId: personId, amountMinor: sign * amount },
    { accountId: walletId, amountMinor: -sign * amount },
  ];
}
