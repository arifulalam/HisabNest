import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { parseAmount, post, formatTaka } from '../src/domain/ledger.ts';
import { SCHEMA } from '../src/db/schema.ts';

test('amounts', () => {
  assert.equal(parseAmount('1,250.5'), 125050);
  assert.equal(parseAmount('৭৪০'), 74000);
  for (const bad of ['', '0', '-1', '1.234', 'abc']) assert.equal(parseAmount(bad), null);
  assert.equal(formatTaka(12345678900), '৳12,34,56,789.00');
});
test('postings balance', () => {
  for (const type of ['expense', 'income'] as const)
    assert.equal(post(type, 'cash', 'food', 740).reduce((s, e) => s + e.amountMinor, 0), 0);
  assert.equal(post('expense', 'cash', 'food', 740)[1].amountMinor, -740);
});
test('schema loads', () => { new DatabaseSync(':memory:').exec(SCHEMA); });
