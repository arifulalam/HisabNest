import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { parseAmount, post, formatTaka } from '../src/domain/ledger.ts';
import { SCHEMA, MIGRATION_2 } from '../src/db/schema.ts';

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
test('upgrade from version 1 keeps accounts and sets their type', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec("INSERT INTO book (id,name,kind,currency) VALUES ('me','Me','personal','BDT'); INSERT INTO account (id,book_id,name,class,subtype) VALUES ('b','me','bKash','asset','cash')");
  db.exec(MIGRATION_2);
  assert.equal(db.prepare('SELECT subtype FROM account').get()!.subtype, 'mobile');
});
