import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import * as store from './store';
import { Item, itemsTotal, mergeRows } from '../domain/items';

const connect = () => SQLite.openDatabaseAsync('hisabnest.db');

export const recent = async () => mergeRows(await store.recent());

export async function loadItems(txnId: string) {
  const db = await connect();
  return db.getAllAsync<Item>(
    'SELECT description AS name, quantity_milli AS qtyMilli, unit, total_minor AS total FROM txn_line WHERE txn_id=? AND description IS NOT NULL ORDER BY position', txnId);
}

/** Saves the entry, then replaces its single line with one line per item. */
export async function saveEntry(kind: 'expense' | 'income', money: string, category: string, amount: number, items: Item[], date: string, editId?: string) {
  const total = items.length ? itemsTotal(items) : amount;
  await store.add(kind, money, category, total, date, editId);
  if (!items.length) return;
  const db = await connect();
  const id = editId ?? (await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM txn WHERE type=? AND status='posted' ORDER BY occurred_at DESC LIMIT 1", kind))!.id;
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.runAsync('DELETE FROM txn_line WHERE txn_id=?', id);
    for (const [position, i] of items.entries()) {
      const unitPrice = i.qtyMilli ? Math.round((i.total * 1000) / i.qtyMilli) : null;
      await tx.runAsync(
        'INSERT INTO txn_line (id,txn_id,position,description,quantity_milli,unit,unit_price_minor,total_minor,category_id) VALUES (?,?,?,?,?,?,?,?,?)',
        randomUUID(), id, position, i.name, i.qtyMilli, i.unit, unitPrice, i.total, category);
    }
  });
}
