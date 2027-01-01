import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loanEntries } from '../src/domain/loans.ts';

test('lending and getting it back cancel out', () => {
  const all = [...loanEntries('gave', 'rahim', 'cash', 50000), ...loanEntries('received', 'rahim', 'cash', 50000)];
  assert.equal(all.reduce((s, e) => s + e.amountMinor, 0), 0);
  assert.equal(loanEntries('gave', 'rahim', 'cash', 5)[0].amountMinor, 5);
  assert.equal(loanEntries('received', 'rahim', 'cash', 5)[0].amountMinor, -5);
});
