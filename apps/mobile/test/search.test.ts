import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search } from '../src/domain/search.ts';

test('finds by item, category and type', () => {
  const rows = [
    { id: '1', type: 'expense', date: '2027-01-01', category: 'Food', account: 'Cash', amount: 21000 },
    { id: '2', type: 'income', date: '2027-01-02', category: 'Salary', account: 'Bank', amount: 500000 },
  ];
  const items = [{ txnId: '1', name: 'Onion', qtyMilli: 2000, unit: 'kg', total: 12000 }];
  assert.equal(search(rows, items, 'onion', 'all')[0].hits.length, 1);
  assert.equal(search(rows, items, 'bank', 'all')[0].row.id, '2');
  assert.equal(search(rows, items, '', 'expense').length, 1);
  assert.equal(search(rows, items, 'rent', 'all').length, 0);
});
