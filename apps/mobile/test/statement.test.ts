import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA } from '../src/db/schema.ts';
import { statement, STATEMENT_SQL } from '../src/domain/statement.ts';

test('account statement for a date range', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec(`INSERT INTO book (id,name,kind,currency) VALUES ('me','Me','personal','BDT');
    INSERT INTO account (id,book_id,name,class,subtype) VALUES ('c','me','Cash','asset','cash'),('f','me','Food','expense','category'),('s','me','Salary','income','category');
    INSERT INTO txn (id,book_id,type,txn_date,occurred_at) VALUES ('1','me','income','2026-12-01','a'),('2','me','expense','2027-01-01','b'),('3','me','expense','2027-02-01','c');
    INSERT INTO entry VALUES ('a','1','c',1000),('b','1','s',-1000),('c','2','c',-300),('d','2','f',300),('e','3','c',-50),('f','3','f',50)`);
  const all = db.prepare(STATEMENT_SQL).all('c') as unknown as { date: string; amount: number; other: string }[];
  const r = statement(all, '2027-01-01', '2027-01-31');
  assert.deepEqual([r.before, r.moneyIn, r.moneyOut, r.after, r.rows.length], [1000, 0, 300, 700, 1]);
  assert.equal(r.rows[0].other, 'Food');
});
