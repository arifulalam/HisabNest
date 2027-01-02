import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { loanEntries } from '../domain/loans';

const connect = () => SQLite.openDatabaseAsync('hisabnest.db');

export type LoanRow = { id: string; date: string; wallet: string; amount: number; note: string | null };

/** amount is positive when you gave money, negative when you received it. */
export async function loanHistory(personId: string) {
  const db = await connect();
  return db.getAllAsync<LoanRow>(
    `SELECT t.id, t.txn_date AS date, w.name AS wallet, p.amount_minor AS amount, t.memo AS note
     FROM txn t JOIN entry p ON p.txn_id=t.id AND p.account_id=?
     JOIN entry e ON e.txn_id=t.id AND e.account_id<>p.account_id JOIN account w ON w.id=e.account_id
     WHERE t.status='posted' ORDER BY t.txn_date DESC, t.occurred_at DESC`, personId);
}

export async function saveNote(txnId: string, note: string) {
  const db = await connect();
  await db.runAsync('UPDATE txn SET memo=?, version=version+1 WHERE id=?', note, txnId);
}

export async function saveLoan(direction: 'gave' | 'received', personId: string, newName: string, walletId: string, amount: number, date: string, note: string) {
  const db = await connect();
  await db.withExclusiveTransactionAsync(async tx => {
    let person = personId;
    if (!person) {
      const found = await tx.getFirstAsync<{ id: string }>("SELECT id FROM account WHERE subtype='loan' AND lower(name)=lower(?)", newName);
      person = found?.id ?? randomUUID();
      if (!found) await tx.runAsync("INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,'me',?,'liability','loan')", person, newName);
    }
    const id = randomUUID();
    await tx.runAsync("INSERT INTO txn (id,book_id,type,txn_date,occurred_at,memo) VALUES (?,'me','loan',?,?,?)", id, date, new Date().toISOString(), note);
    for (const e of loanEntries(direction, person, walletId, amount))
      await tx.runAsync('INSERT INTO entry (id,txn_id,account_id,amount_minor) VALUES (?,?,?,?)', randomUUID(), id, e.accountId, e.amountMinor);
  });
}
