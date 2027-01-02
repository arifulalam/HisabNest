import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { loanEntries } from '../domain/loans';

const connect = () => SQLite.openDatabaseAsync('hisabnest.db');

export type LoanRow = { id: string; date: string; wallet: string; walletId: string; amount: number; note: string | null };

/** amount is positive when you gave money, negative when you received it. */
export async function loanHistory(personId: string) {
  const db = await connect();
  return db.getAllAsync<LoanRow>(
    `SELECT t.id, t.txn_date AS date, w.name AS wallet, w.id AS walletId, p.amount_minor AS amount, t.memo AS note
     FROM txn t JOIN entry p ON p.txn_id=t.id AND p.account_id=?
     JOIN entry e ON e.txn_id=t.id AND e.account_id<>p.account_id JOIN account w ON w.id=e.account_id
     WHERE t.status='posted' ORDER BY t.txn_date DESC, t.occurred_at DESC`, personId);
}

/** Adds a record, or with editId replaces one and keeps its old values in the history. */
export async function saveLoan(direction: 'gave' | 'received', personId: string, newName: string, walletId: string, amount: number, date: string, note: string, editId?: string) {
  const db = await connect();
  await db.withExclusiveTransactionAsync(async tx => {
    let person = personId;
    if (!person) {
      const found = await tx.getFirstAsync<{ id: string }>("SELECT id FROM account WHERE subtype='loan' AND lower(name)=lower(?)", newName);
      person = found?.id ?? randomUUID();
      if (!found) await tx.runAsync("INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,'me',?,'liability','loan')", person, newName);
    }
    const id = editId ?? randomUUID(), now = new Date().toISOString();
    if (editId) {
      const before = {
        txn: await tx.getFirstAsync('SELECT * FROM txn WHERE id=?', id),
        entries: await tx.getAllAsync('SELECT * FROM entry WHERE txn_id=?', id),
      };
      await tx.runAsync("INSERT INTO audit_event (id,entity,entity_id,action,device_id,at,before_json) VALUES (?,'txn',?,'edit','this-phone',?,?)", randomUUID(), id, now, JSON.stringify(before));
      await tx.runAsync('DELETE FROM entry WHERE txn_id=?', id);
      await tx.runAsync('UPDATE txn SET txn_date=?, memo=?, version=version+1 WHERE id=?', date, note, id);
    } else {
      await tx.runAsync("INSERT INTO txn (id,book_id,type,txn_date,occurred_at,memo) VALUES (?,'me','loan',?,?,?)", id, date, now, note);
    }
    for (const e of loanEntries(direction, person, walletId, amount))
      await tx.runAsync('INSERT INTO entry (id,txn_id,account_id,amount_minor) VALUES (?,?,?,?)', randomUUID(), id, e.accountId, e.amountMinor);
  });
}
