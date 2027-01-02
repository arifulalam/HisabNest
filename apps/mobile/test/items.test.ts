import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemsTotal, latestEntries, mergeRows } from '../src/domain/items.ts';

test('item totals and one row per entry', () => {
  assert.equal(itemsTotal([{ name: 'Potato', qtyMilli: 3000, unit: 'kg', total: 9000 }, { name: 'Onion', qtyMilli: 2000, unit: 'kg', total: 12000 }]), 21000);
  const rows = mergeRows([{ id: 'a', amount: 9000 }, { id: 'a', amount: 12000 }, { id: 'b', amount: 5 }]);
  assert.deepEqual(rows, [{ id: 'a', amount: 21000 }, { id: 'b', amount: 5 }]);
});

test('the limit counts entries, not item lines', () => {
  const rows = [{ id: 'a', amount: 1 }, { id: 'a', amount: 1 }, { id: 'b', amount: 1 }, { id: 'b', amount: 1 }];
  assert.deepEqual(latestEntries(rows, 2), [{ id: 'a', amount: 2 }, { id: 'b', amount: 2 }]);
});
