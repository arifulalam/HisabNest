import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceHistory } from '../src/domain/prices.ts';

test('prices are grouped by item and unit, newest first', () => {
  const list = priceHistory([
    { name: 'Onion', unit: 'kg', unitPrice: 7000, total: 14000, date: '2027-01-02' },
    { name: 'onion ', unit: 'kg', unitPrice: 6000, total: 12000, date: '2026-12-01' },
    { name: 'Soap', unit: null, unitPrice: null, total: 5000, date: '2026-12-01' },
  ]);
  assert.equal(list.length, 2);
  assert.deepEqual([list[0].change, list[0].history.length], [1000, 2]);
  assert.equal(list[1].history[0].price, 5000);
});
