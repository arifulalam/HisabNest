import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { post } from '../domain/ledger';
import { SCHEMA, MIGRATION_2 } from './schema';

export type Account = { id: string; name: string; subtype: string; class: string; balance: number; provider: string | null; number: string | null; kind: string | null; hasOpening: number };
export type Row = { id: string; type: 'expense' | 'income'; date: string; category: string; account: string; amount: number };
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
