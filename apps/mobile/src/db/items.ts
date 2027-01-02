import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import * as store from './store';
import { RECENT_SQL } from './schema';
import { Item, itemsTotal, latestEntries } from '../domain/items';

const connect = () => SQLite.openDatabaseAsync('hisabnest.db');

export async function recent() {
  const db = await connect();
  const rows = await db.getAllAsync<store.Row>(RECENT_SQL.replace('LIMIT 100', ''));
  return latestEntries(rows, 100);
}

export async function loadItems(txnId: string) {
  const db = await connect();
  return db.getAllAsync<Item>(
    'SELECT description AS name, quantity_milli AS qtyMilli, unit, total_minor AS total FROM txn_line WHERE txn_id=? AND description IS NOT NULL ORDER BY position', txnId);
}

/** All tag names, and those on one entry. */
export async function loadTags(txnId?: string) {
  const db = await connect();
  const all = await db.getAllAsync<{ name: string }>('SELECT name FROM tag ORDER BY name');
  const mine = txnId ? await db.getAllAsync<{ name: string }>(
    'SELECT g.name FROM txn_tag x JOIN tag g ON g.id=x.tag_id WHERE x.txn_id=? ORDER BY g.name', txnId) : [];
  return { all: all.map(t => t.name), mine: mine.map(t => t.name) };
}

/** Saves the entry, then its items (one line each) and its tags. */
export async function saveEntry(kind: 'expense' | 'income', money: string, category: string, amount: number, items: Item[], date: string, tags: string[], editId?: string) {
  const total = items.length ? itemsTotal(items) : amount;
  await store.add(kind, money, category, total, date, editId);
  const db = await connect();
  const id = editId ?? (await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM txn WHERE type=? AND status='posted' ORDER BY occurred_at DESC LIMIT 1", kind))!.id;
  await db.withExclusiveTransactionAsync(async tx => {
    if (items.length) await tx.runAsync('DELETE FROM txn_line WHERE txn_id=?', id);
    for (const [position, i] of items.entries()) {
      const unitPrice = i.qtyMilli ? Math.round((i.total * 1000) / i.qtyMilli) : null;
      await tx.runAsync(
        'INSERT INTO txn_line (id,txn_id,position,description,quantity_milli,unit,unit_price_minor,total_minor,category_id) VALUES (?,?,?,?,?,?,?,?,?)',
        randomUUID(), id, position, i.name, i.qtyMilli, i.unit, unitPrice, i.total, category);
    }
    await tx.runAsync('DELETE FROM txn_tag WHERE txn_id=?', id);
    for (const name of tags) {
      let tag = (await tx.getFirstAsync<{ id: string }>('SELECT id FROM tag WHERE lower(name)=lower(?)', name))?.id;
      if (!tag) {
        tag = randomUUID();
        await tx.runAsync("INSERT INTO tag (id,book_id,name) VALUES (?,'me',?)", tag, name);
      }
      await tx.runAsync('INSERT OR IGNORE INTO txn_tag (txn_id,tag_id) VALUES (?,?)', id, tag);
    }
  });
}
