import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBackup, TABLES } from '../src/domain/backup.ts';

test('accepts a balanced backup and refuses bad ones', () => {
  const tables: Record<string, object[]> = Object.fromEntries(TABLES.map(t => [t, []]));
  tables.book = [{ id: 'me' }];
  tables.entry = [{ txn_id: 't', amount_minor: 5 }, { txn_id: 't', amount_minor: -5 }];
  const make = (extra: object) => JSON.stringify({ app: 'HisabNest', format: 1, tables, ...extra });
  assert.equal(parseBackup(make({})).tables.entry.length, 2);
  assert.throws(() => parseBackup(make({ format: 2 })));
  assert.throws(() => parseBackup('{}'));
  tables.entry.pop();
  assert.throws(() => parseBackup(make({})));
});
