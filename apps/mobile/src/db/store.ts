import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { post } from '../domain/ledger';
import { SCHEMA } from './schema';

export type Account = { id: string; name: string; subtype: string; class: string; balance: number };
export type Row = { id: string; type: 'expense' | 'income'; date: string; category: string; account: string; amount: number };
const BOOK = 'me';
let db: SQLite.SQLiteDatabase;

export async function open() {
  db = await SQLite.openDatabaseAsync('hisabnest.db');
  await db.execAsync('PRAGMA foreign_keys = ON');
  const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (v?.user_version) return;
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync(SCHEMA);
    await tx.runAsync("INSERT INTO book (id,name,kind,currency) VALUES (?,'Me','personal','BDT')", BOOK);
    const seed = { asset: ['Cash', 'Bank', 'bKash'], expense: ['Food', 'Rent', 'Transport', 'Medicine', 'Bills', 'Other'], income: ['Salary', 'Sales', 'Other income'] };
    for (const [cls, names] of Object.entries(seed))
      for (const name of names)
        await tx.runAsync('INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,?,?,?,?)',
          randomUUID(), BOOK, name, cls, cls === 'asset' ? 'cash' : 'category');
    await tx.execAsync('PRAGMA user_version = 1');
  });
}

export const accounts = () => db.getAllAsync<Account>(
  `SELECT a.id,a.name,a.subtype,a.class,b.balance_minor AS balance
   FROM account a JOIN account_balance b ON b.account_id=a.id ORDER BY a.rowid`);

export const recent = () => db.getAllAsync<Row>(
  `SELECT t.id,t.type,t.txn_date AS date,c.name AS category,m.name AS account,l.total_minor AS amount
   FROM txn t JOIN txn_line l ON l.txn_id=t.id JOIN account c ON c.id=l.category_id
   JOIN entry e ON e.txn_id=t.id AND e.account_id<>c.id JOIN account m ON m.id=e.account_id
   WHERE t.status='posted' ORDER BY t.occurred_at DESC LIMIT 100`);

export async function add(type: 'expense' | 'income', moneyId: string, categoryId: string, amount: number) {
  const entries = post(type, moneyId, categoryId, amount);
  const id = randomUUID(), now = new Date();
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.runAsync('INSERT INTO txn (id,book_id,type,txn_date,occurred_at) VALUES (?,?,?,?,?)', id, BOOK, type, day, now.toISOString());
    await tx.runAsync('INSERT INTO txn_line (id,txn_id,position,total_minor,category_id) VALUES (?,?,0,?,?)', randomUUID(), id, amount, categoryId);
    for (const e of entries)
      await tx.runAsync('INSERT INTO entry (id,txn_id,account_id,amount_minor) VALUES (?,?,?,?)', randomUUID(), id, e.accountId, e.amountMinor);
  });
}

export const voidTxn = (id: string) => db.runAsync("UPDATE txn SET status='void', version=version+1 WHERE id=?", id);
