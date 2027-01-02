import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import AccountDropdown from './AccountDropdown';
import AddCategory from './AddCategory';
import DateStepper, { today } from './DateStepper';
import Screen from './Screen';
import * as store from './db/store';
import { loadItems, loadTags, saveEntry } from './db/items';
import { Item, itemsTotal } from './domain/items';
import { formatTaka, parseAmount } from './domain/ledger';
import { parseTags } from './domain/tags';

const UNITS = ['kg', 'g', 'litre', 'pcs', 'dozen', 'bottle', 'can', 'packet'];

async function hiddenCategories() {
  const db = await SQLite.openDatabaseAsync('hisabnest.db');
  return (await db.getAllAsync<{ id: string }>('SELECT id FROM account WHERE archived=1')).map(a => a.id);
}

type Props = {
  kind: 'expense' | 'income'; row: store.Row | null; accounts: store.Account[];
  onNewCategory: () => Promise<void>; onBack: () => void; onSaved: () => void; onRemove: (id: string) => void;
  onDirty: (dirty: boolean) => void;
};

export default function EntryForm({ kind, row, accounts, onNewCategory, onBack, onSaved, onRemove, onDirty }: Props) {
  const wallets = accounts.filter(a => a.class === 'asset');
  const [amount, setAmount] = useState(row ? String(row.amount / 100) : '');
  const [money, setMoney] = useState(row?.moneyId ?? wallets[0]?.id ?? '');
  const [category, setCategory] = useState(row?.categoryId ?? '');
  const [date, setDate] = useState(row?.date ?? today());
  const [items, setItems] = useState<Item[]>([]);
  const [itemizing, setItemizing] = useState(false);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [unit, setUnit] = useState(0);
  const [price, setPrice] = useState('');
  const [tags, setTags] = useState('');
  const [known, setKnown] = useState<string[]>([]);
  const [hidden, setHidden] = useState<string[]>([]);
  const [busy, setBusy] = useState(!!row);

  useEffect(() => {
    const start = async () => {
      setHidden(await hiddenCategories());
      const t = await loadTags(row?.id);
      setKnown(t.all);
      if (!row) return;
      setTags(t.mine.join(', '));
      const list = await loadItems(row.id);
      setItems(list); setItemizing(list.length > 0); setBusy(false);
    };
    start().catch(e => Alert.alert('Could not load the entry', String(e)));
  }, []);

  // Unsaved changes: compare with how the screen looked once it had loaded.
  const now = JSON.stringify([amount, money, category, date, items, tags, name, qty, price]);
  const before = useRef<string | null>(null);
  useEffect(() => {
    if (before.current === null) { if (!busy) before.current = now; return; }
    onDirty(now !== before.current);
  }, [now, busy]);

  // Items are for purchases. Older income entries that already have items can still be edited.
  const canItemize = kind === 'expense' || items.length > 0;
  const total = items.length ? itemsTotal(items) : parseAmount(amount);
  const pending = !!(name.trim() || qty.trim() || price.trim());
  const ready = !!total && !!money && !!category && !pending && !busy;
  const chosenTags = parseTags(tags);
  const hasTag = (tag: string) => chosenTags.some(t => t.toLowerCase() === tag.toLowerCase());
  const toggleTag = (tag: string) => setTags(
    (hasTag(tag) ? chosenTags.filter(t => t.toLowerCase() !== tag.toLowerCase()) : [...chosenTags, tag]).join(', '));

  const addItem = () => {
    const cost = parseAmount(price);
    const count = qty.trim() ? parseAmount(qty) : null;
    if (!name.trim() || !cost || (qty.trim() && !count)) return Alert.alert('Enter the item name and price, and check the quantity');
    setItems([...items, { name: name.trim(), qtyMilli: count ? count * 10 : null, unit: count ? UNITS[unit] : null, total: cost }]);
    setName(''); setQty(''); setPrice('');
  };
  const save = async () => {
    if (!ready) return;
    setBusy(true);
    try { await saveEntry(kind, money, category, total, items, date, chosenTags, row?.id); onSaved(); }
    catch (e) { setBusy(false); Alert.alert('Could not save', String(e)); }
  };

  return (
    <Screen title={kind === 'income' ? 'Money in' : 'Money out'} onBack={onBack}>
      {items.length
        ? <Text style={s.big}>{formatTaka(itemsTotal(items))}</Text>
        : <TextInput autoFocus={!row} keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.big} />}

      {items.map((item, index) => (
        <View key={index} style={s.line}>
          <Text style={{ flex: 1, color: '#14201E' }}>{item.name}{item.qtyMilli ? ` · ${item.qtyMilli / 1000} ${item.unit}` : ''}</Text>
          <Text style={{ color: '#14201E' }}>{formatTaka(item.total)}</Text>
          <Pressable onPress={() => setItems(items.filter((_, i) => i !== index))} style={{ paddingLeft: 16 }}><Text style={s.red}>✕</Text></Pressable>
        </View>))}
      {!canItemize ? null : itemizing ? <View style={{ gap: 8 }}>
        <TextInput placeholder="Item (e.g. Potato)" value={name} onChangeText={setName} style={s.input} />
        <View style={s.line}>
          <TextInput placeholder="Qty" keyboardType="decimal-pad" value={qty} onChangeText={setQty} style={[s.input, { flex: 1 }]} />
          <Pressable onPress={() => setUnit((unit + 1) % UNITS.length)} style={[s.chip, { marginHorizontal: 8 }]}><Text>{UNITS[unit]} ▾</Text></Pressable>
          <TextInput placeholder="Price ৳" keyboardType="decimal-pad" value={price} onChangeText={setPrice} style={[s.input, { flex: 1 }]} />
        </View>
        <Pressable onPress={addItem}><Text style={s.link}>+ Add item</Text></Pressable>
      </View> : <Pressable onPress={() => setItemizing(true)}><Text style={s.link}>+ Add items (optional)</Text></Pressable>}

      <AccountDropdown label={kind === 'income' ? 'Money into' : 'Paid from'} accounts={wallets} value={money} onChange={setMoney} />
      <Text style={s.label}>For</Text>
      <View style={s.wrap}>{accounts.filter(a => a.class === kind && (a.id === category || !hidden.includes(a.id))).map(a => (
        <Pressable key={a.id} onPress={() => setCategory(a.id)} style={[s.chip, category === a.id && s.on]}>
          <Text style={{ color: category === a.id ? '#fff' : '#14201E' }}>{a.name}</Text>
        </Pressable>))}
      </View>
      <AddCategory kind={kind} onAdded={id => { setHidden(h => h.filter(x => x !== id)); onNewCategory().then(() => setCategory(id)); }} />
      <DateStepper value={date} onChange={setDate} />
      <TextInput placeholder="Tags (optional): Eid, Office trip" value={tags} onChangeText={setTags} style={s.input} />
      {known.length > 0 && <View style={s.wrap}>{known.map(tag => (
        <Pressable key={tag} onPress={() => toggleTag(tag)} style={[s.chip, hasTag(tag) && s.on]}>
          <Text style={{ color: hasTag(tag) ? '#fff' : '#14201E' }}>#{tag}</Text>
        </Pressable>))}
      </View>}
      {!!row && <Pressable onPress={() => onRemove(row.id)} style={{ alignItems: 'center' }}><Text style={s.red}>Remove this entry</Text></Pressable>}
      {pending && <Text style={s.red}>Tap “+ Add item” to include what you typed.</Text>}
      <Pressable disabled={!ready} onPress={save} style={[s.save, !ready && { opacity: 0.4 }]}><Text style={s.saveText}>Save</Text></Pressable>
    </Screen>
  );
}

const s = StyleSheet.create({
  big: { fontSize: 40, fontWeight: '800', color: '#14201E' },
  label: { color: '#5B6B68' },
  link: { color: '#0F5C55', fontWeight: '700' },
  red: { color: '#B3412E' },
  line: { flexDirection: 'row', alignItems: 'center' },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 12, fontSize: 16, color: '#14201E' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99, backgroundColor: '#F4F7F6' },
  on: { backgroundColor: '#0F5C55' },
  save: { backgroundColor: '#0F5C55', borderRadius: 16, padding: 16, alignItems: 'center' },
  saveText: { fontSize: 18, fontWeight: '700', color: '#fff' },
});
