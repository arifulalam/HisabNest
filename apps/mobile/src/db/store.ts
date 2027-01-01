import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { post, transfer } from '../domain/ledger';
import { SCHEMA, MIGRATION_2, RECENT_SQL } from './schema';

export type Account = { id: string; name: string; subtype: string; class: string; balance: number; provider: string | null; number: string | null; kind: string | null; hasOpening: number };
export type Row = { id: string; type: 'expense' | 'income' | 'transfer'; date: string; category: string; account: string; amount: number; moneyId: string; categoryId: string | null; toId: string | null; fee: number };
const BOOK = 'me';
let db: SQLite.SQLiteDatabase;

export async function open() {
  db = await SQLite.openDatabaseAsync('hisabnest.db');
  await db.execAsync('PRAGMA foreign_keys = ON');
  const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = v?.user_version ?? 0;
  if (version < 1) await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync(SCHEMA);
    await tx.runAsync("INSERT INTO book (id,name,kind,currency) VALUES (?,'Me','personal','BDT')", BOOK);
    const seed = { asset: ['Cash', 'Bank', 'bKash'], expense: ['Food', 'Rent', 'Transport', 'Medicine', 'Bills', 'Other'], income: ['Salary', 'Sales', 'Other income'] };
    for (const [cls, names] of Object.entries(seed))
      for (const name of names)
        await tx.runAsync('INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,?,?,?,?)',
          randomUUID(), BOOK, name, cls, cls === 'asset' ? 'cash' : 'category');
    await tx.execAsync('PRAGMA user_version = 1');
  });
  if (version < 2) await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync(MIGRATION_2);
    await tx.execAsync('PRAGMA user_version = 2');
  });
}

export const accounts = () => db.getAllAsync<Account>(
  `SELECT a.id,a.name,a.subtype,a.class,b.balance_minor AS balance,d.provider,d.number,d.kind,
     EXISTS(SELECT 1 FROM entry e JOIN txn t ON t.id=e.txn_id WHERE e.account_id=a.id AND t.type='opening' AND t.status='posted') AS hasOpening
   FROM account a JOIN account_balance b ON b.account_id=a.id
   LEFT JOIN account_detail d ON d.account_id=a.id ORDER BY a.rowid`);

export const recent = () => db.getAllAsync<Row>(RECENT_SQL);

/** New entry, or replace an existing one and keep its old values in the history. */
async function writeHeader(tx: SQLite.SQLiteDatabase, id: string, type: string, date: string, editing: boolean) {
  const now = new Date().toISOString();
  if (!editing) {
    await tx.runAsync('INSERT INTO txn (id,book_id,type,txn_date,occurred_at) VALUES (?,?,?,?,?)', id, BOOK, type, date, now);
    return;
  }
  const before = {
    txn: await tx.getFirstAsync('SELECT * FROM txn WHERE id=?', id),
    lines: await tx.getAllAsync('SELECT * FROM txn_line WHERE txn_id=?', id),
    entries: await tx.getAllAsync('SELECT * FROM entry WHERE txn_id=?', id),
  };
  await tx.runAsync("INSERT INTO audit_event (id,entity,entity_id,action,device_id,at,before_json) VALUES (?,'txn',?,'edit','this-phone',?,?)", randomUUID(), id, now, JSON.stringify(before));
  await tx.runAsync('DELETE FROM entry WHERE txn_id=?', id);
  await tx.runAsync('DELETE FROM txn_line WHERE txn_id=?', id);
  await tx.runAsync('UPDATE txn SET txn_date=?, version=version+1 WHERE id=?', date, id);
}

export async function add(type: 'expense' | 'income', moneyId: string, categoryId: string, amount: number, date: string, editId?: string) {
  const entries = post(type, moneyId, categoryId, amount);
  const id = editId ?? randomUUID();
  await db.withExclusiveTransactionAsync(async tx => {
    await writeHeader(tx, id, type, date, !!editId);
    await tx.runAsync('INSERT INTO txn_line (id,txn_id,position,total_minor,category_id) VALUES (?,?,0,?,?)', randomUUID(), id, amount, categoryId);
    for (const e of entries)
      await tx.runAsync('INSERT INTO entry (id,txn_id,account_id,amount_minor) VALUES (?,?,?,?)', randomUUID(), id, e.accountId, e.amountMinor);
  });
}

export const voidTxn = (id: string) => db.runAsync("UPDATE txn SET status='void', version=version+1 WHERE id=?", id);

export type AccountInput = { id?: string; subtype: string; name: string; provider: string; number: string; kind: string; opening: number | null };

export async function saveAccount(a: AccountInput) {
  const id = a.id ?? randomUUID(), now = new Date();
  await db.withExclusiveTransactionAsync(async tx => {
    if (a.id) await tx.runAsync('UPDATE account SET name=? WHERE id=?', a.name, id);
    else await tx.runAsync("INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,?,?,'asset',?)", id, BOOK, a.name, a.subtype);
    await tx.runAsync('INSERT OR REPLACE INTO account_detail (account_id,provider,number,kind) VALUES (?,?,?,?)', id, a.provider, a.number, a.kind);
    if (!a.opening) return;
    let equity = (await tx.getFirstAsync<{ id: string }>("SELECT id FROM account WHERE book_id=? AND subtype='opening'", BOOK))?.id;
    if (!equity) {
      equity = randomUUID();
      await tx.runAsync("INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,?,'Opening balance','equity','opening')", equity, BOOK);
    }
    const txn = randomUUID();
    await tx.runAsync("INSERT INTO txn (id,book_id,type,txn_date,occurred_at) VALUES (?,?,'opening',?,?)", txn, BOOK, now.toLocaleDateString('en-CA'), now.toISOString());
    for (const [account, amount] of [[id, a.opening], [equity, -a.opening]] as const)
      await tx.runAsync('INSERT INTO entry (id,txn_id,account_id,amount_minor) VALUES (?,?,?,?)', randomUUID(), txn, account, amount);
  });
}

export async function addTransfer(fromId: string, toId: string, amount: number, fee: number, date: string, editId?: string) {
  const id = editId ?? randomUUID();
  await db.withExclusiveTransactionAsync(async tx => {
    let feeId = '';
    if (fee) {
      feeId = (await tx.getFirstAsync<{ id: string }>("SELECT id FROM account WHERE book_id=? AND class='expense' AND name='Charges'", BOOK))?.id ?? '';
      if (!feeId) {
        feeId = randomUUID();
        await tx.runAsync("INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,?,'Charges','expense','category')", feeId, BOOK);
      }
    }
    await writeHeader(tx, id, 'transfer', date, !!editId);
    if (fee) await tx.runAsync('INSERT INTO txn_line (id,txn_id,position,total_minor,category_id) VALUES (?,?,0,?,?)', randomUUID(), id, fee, feeId);
    for (const e of transfer(fromId, toId, amount, fee, feeId))
      await tx.runAsync('INSERT INTO entry (id,txn_id,account_id,amount_minor) VALUES (?,?,?,?)', randomUUID(), id, e.accountId, e.amountMinor);
  });
}
