import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA } from '../src/db/schema.ts';
import { REPORT_SQL, shiftMonth } from '../src/domain/reports.ts';

test('monthly report counts only that month and skips removed entries', () => {
  const db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  db.exec(`INSERT INTO book (id,name,kind,currency) VALUES ('me','Me','personal','BDT');
    INSERT INTO account (id,book_id,name,class,subtype) VALUES ('f','me','Food','expense','category'),('s','me','Salary','income','category');
    INSERT INTO txn (id,book_id,type,txn_date,occurred_at,status) VALUES
      ('1','me','expense','2027-01-05','x','posted'),('2','me','income','2027-01-01','x','posted'),
      ('3','me','expense','2026-12-31','x','posted'),('4','me','expense','2027-01-02','x','void');
    INSERT INTO entry VALUES ('a','1','f',500),('b','2','s',-9000),('c','3','f',70),('d','4','f',80)`);
  const rows = db.prepare(REPORT_SQL).all('2027-01').map(r => [r.kind, r.name, r.total]);
  assert.deepEqual(rows, [['income', 'Salary', 9000], ['expense', 'Food', 500]]);
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
});
