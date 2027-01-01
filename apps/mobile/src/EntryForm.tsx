import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AddCategory from './AddCategory';
import DateStepper, { today } from './DateStepper';
import * as store from './db/store';
import { loadItems, saveEntry } from './db/items';
import { Item, itemsTotal } from './domain/items';
import { formatTaka, parseAmount } from './domain/ledger';

const UNITS = ['kg', 'g', 'litre', 'pcs', 'dozen', 'bottle', 'can', 'packet'];

type Props = {
  kind: 'expense' | 'income'; row: store.Row | null; accounts: store.Account[];
  onNewCategory: () => Promise<void>; onClose: () => void; onSaved: () => void; onRemove: (id: string) => void;
};

export default function EntryForm({ kind, row, accounts, onNewCategory, onClose, onSaved, onRemove }: Props) {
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
  const [busy, setBusy] = useState(!!row);

  useEffect(() => {
    if (!row) return;
    loadItems(row.id).then(list => { setItems(list); setItemizing(list.length > 0); setBusy(false); })
      .catch(e => Alert.alert('Could not load items', String(e)));
  }, []);

  const total = items.length ? itemsTotal(items) : parseAmount(amount);
  const pending = !!(name.trim() || qty.trim() || price.trim());
  const ready = !!total && !!money && !!category && !pending && !busy;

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
    try { await saveEntry(kind, money, category, total, items, date, row?.id); onSaved(); }
    catch (e) { setBusy(false); Alert.alert('Could not save', String(e)); }
  };

  const chips = (list: store.Account[], chosen: string, pick: (id: string) => void) => (
    <View style={s.wrap}>{list.map(a => (
      <Pressable key={a.id} onPress={() => pick(a.id)} style={[s.chip, chosen === a.id && s.on]}>
        <Text style={{ color: chosen === a.id ? '#fff' : '#14201E' }}>{a.name}</Text>
      </Pressable>))}
    </View>);

  return (
    <Modal animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <ScrollView style={s.sheet} contentContainerStyle={{ padding: 22, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>{kind === 'income' ? 'Money in' : 'Money out'}</Text>
          {items.length
            ? <Text style={s.big}>{formatTaka(itemsTotal(items))}</Text>
            : <TextInput autoFocus={!row} keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.big} />}

          {items.map((item, index) => (
            <View key={index} style={s.line}>
              <Text style={{ flex: 1, color: '#14201E' }}>{item.name}{item.qtyMilli ? ` · ${item.qtyMilli / 1000} ${item.unit}` : ''}</Text>
              <Text style={{ color: '#14201E' }}>{formatTaka(item.total)}</Text>
              <Pressable onPress={() => setItems(items.filter((_, i) => i !== index))} style={{ paddingLeft: 16 }}><Text style={s.red}>✕</Text></Pressable>
            </View>))}
          {itemizing ? <View style={{ gap: 8 }}>
            <TextInput placeholder="Item (e.g. Potato)" value={name} onChangeText={setName} style={s.input} />
            <View style={s.line}>
              <TextInput placeholder="Qty" keyboardType="decimal-pad" value={qty} onChangeText={setQty} style={[s.input, { flex: 1 }]} />
              <Pressable onPress={() => setUnit((unit + 1) % UNITS.length)} style={[s.chip, { marginHorizontal: 8 }]}><Text>{UNITS[unit]} ▾</Text></Pressable>
              <TextInput placeholder="Price ৳" keyboardType="decimal-pad" value={price} onChangeText={setPrice} style={[s.input, { flex: 1 }]} />
            </View>
            <Pressable onPress={addItem}><Text style={s.link}>+ Add item</Text></Pressable>
          </View> : <Pressable onPress={() => setItemizing(true)}><Text style={s.link}>+ Add items (optional)</Text></Pressable>}

          <Text style={s.label}>{kind === 'income' ? 'Into' : 'Paid from'}</Text>
          {chips(wallets, money, setMoney)}
          <Text style={s.label}>For</Text>
          {chips(accounts.filter(a => a.class === kind), category, setCategory)}
          <AddCategory kind={kind} onAdded={id => onNewCategory().then(() => setCategory(id))} />
          <DateStepper value={date} onChange={setDate} />
          {!!row && <Pressable onPress={() => onRemove(row.id)} style={{ alignItems: 'center' }}><Text style={s.red}>Remove this entry</Text></Pressable>}
          {pending && <Text style={s.red}>Tap “+ Add item” to include what you typed.</Text>}
          <Pressable disabled={!ready} onPress={save} style={[s.save, !ready && { opacity: 0.4 }]}><Text style={[s.title, { color: '#fff' }]}>Save</Text></Pressable>
          <Pressable onPress={onClose} style={{ padding: 12, alignItems: 'center' }}><Text style={s.label}>Cancel</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' },
  sheet: { maxHeight: '90%', flexGrow: 0, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  title: { fontSize: 18, fontWeight: '700', color: '#14201E' },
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
});
