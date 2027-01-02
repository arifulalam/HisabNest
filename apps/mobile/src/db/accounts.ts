import * as SQLite from 'expo-sqlite';
import * as store from './store';

// archived: 0 = shown, 1 = hidden (can come back), 2 = deleted
const connect = () => SQLite.openDatabaseAsync('hisabnest.db');

export async function hiddenAccounts() {
  const db = await connect();
  return db.getAllAsync<{ id: string; name: string; archived: number }>("SELECT id, name, archived FROM account WHERE class='asset' AND archived>0 ORDER BY name");
}

export async function showAccount(id: string) {
  const db = await connect();
  await db.runAsync('UPDATE account SET archived=0 WHERE id=?', id);
}

/** The account's starting balance records and their total. */
export async function openingOf(id: string) {
  const db = await connect();
  const rows = await db.getAllAsync<{ txnId: string; amount: number }>(
    "SELECT t.id AS txnId, e.amount_minor AS amount FROM entry e JOIN txn t ON t.id=e.txn_id WHERE e.account_id=? AND t.type='opening' AND t.status='posted'", id);
  return { ids: rows.map(r => r.txnId), amount: rows.reduce((sum, r) => sum + r.amount, 0) };
}

/** True when the account has records other than its starting balance. */
export async function isUsed(id: string) {
  const db = await connect();
  return !!(await db.getFirstAsync("SELECT 1 FROM entry e JOIN txn t ON t.id=e.txn_id WHERE e.account_id=? AND t.type<>'opening' AND t.status='posted' LIMIT 1", id));
}

/** Used accounts are only hidden, so old records keep their account. */
export async function removeAccount(id: string, used: boolean) {
  if (!used) for (const txn of (await openingOf(id)).ids) await store.voidTxn(txn);
  const db = await connect();
  await db.runAsync('UPDATE account SET archived=? WHERE id=?', used ? 1 : 2, id);
}
