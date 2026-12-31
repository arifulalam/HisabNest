import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { parseAmount, post, transfer, formatTaka } from '../src/domain/ledger.ts';
import { SCHEMA, MIGRATION_2, RECENT_SQL } from '../src/db/schema.ts';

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
test('transfer with charge balances and shows once', () => {
  const entries = transfer('b', 'k', 100000, 500, 'f');
  assert.equal(entries.reduce((s, e) => s + e.amountMinor, 0), 0);
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec(`INSERT INTO book (id,name,kind,currency) VALUES ('me','Me','personal','BDT');
    INSERT INTO account (id,book_id,name,class,subtype) VALUES ('b','me','Bank','asset','bank'),('k','me','bKash','asset','mobile'),('f','me','Charges','expense','category');
    INSERT INTO txn (id,book_id,type,txn_date,occurred_at) VALUES ('t','me','transfer','2026-12-31','x');
    INSERT INTO txn_line (id,txn_id,position,total_minor,category_id) VALUES ('l','t',0,500,'f')`);
  entries.forEach((e, i) => db.prepare('INSERT INTO entry VALUES (?,?,?,?)').run(String(i), 't', e.accountId, e.amountMinor));
  const rows = db.prepare(RECENT_SQL).all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].account, 'Bank → bKash');
});
