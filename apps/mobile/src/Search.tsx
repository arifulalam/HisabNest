import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { RECENT_SQL } from './db/schema';
import { mergeRows } from './domain/items';
import { formatTaka } from './domain/ledger';
import { Found, FoundItem, search } from './domain/search';

const TYPES = [['all', 'All'], ['expense', 'Money out'], ['income', 'Money in'], ['transfer', 'Transfers']];

export default function Search() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Found[]>([]);
  const [items, setItems] = useState<FoundItem[]>([]);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');

  const show = async () => {
    try {
      const db = await SQLite.openDatabaseAsync('hisabnest.db');
      setRows(mergeRows(await db.getAllAsync<Found>(RECENT_SQL.replace('LIMIT 100', ''))));
      setItems(await db.getAllAsync<FoundItem>(
        'SELECT txn_id AS txnId, description AS name, quantity_milli AS qtyMilli, unit, total_minor AS total FROM txn_line WHERE description IS NOT NULL'));
      setQuery(''); setType('all'); setOpen(true);
    } catch (e) { Alert.alert('Could not open search', String(e)); }
  };
  const results = open ? search(rows, items, query, type) : [];
  const total = results.reduce((sum, r) => sum + r.row.amount, 0);

  return (<>
    <Pressable onPress={show} style={s.button}><Text style={s.link}>\ud83d\udd0d Search</Text></Pressable>
    {open && <Modal animationType="slide" onRequestClose={() => setOpen(false)}>
      <ScrollView contentContainerStyle={{ padding: 22, paddingTop: 48, gap: 12 }} keyboardShouldPersistTaps="handled">
        <TextInput autoFocus placeholder="Item, category, account, date or amount" value={query} onChangeText={setQuery} style={s.input} />
        <View style={s.wrap}>{TYPES.map(([value, label]) => (
          <Pressable key={value} onPress={() => setType(value)} style={[s.chip, type === value && s.on]}>
            <Text style={{ color: type === value ? '#fff' : '#14201E' }}>{label}</Text>
          </Pressable>))}
        </View>
        <Text style={s.soft}>{results.length} found{type !== 'all' && results.length ? ` \u00b7 entries total ${formatTaka(total)}` : ''}</Text>
        {results.slice(0, 100).map(({ row, hits }) => (
          <View key={row.id} style={s.row}>
            <View style={s.line}><Text style={s.title}>{row.category}</Text><Text style={s.title}>{formatTaka(row.amount)}</Text></View>
            <Text style={s.soft}>{row.account} \u00b7 {row.date}</Text>
            {hits.map((h, i) => (
              <Text key={i} style={s.hit}>{h.name}{h.qtyMilli ? ` \u00b7 ${h.qtyMilli / 1000} ${h.unit}` : ''} \u00b7 {formatTaka(h.total)}</Text>))}
          </View>))}
        <Pressable onPress={() => setOpen(false)} style={{ padding: 16, alignItems: 'center' }}><Text style={s.link}>Close</Text></Pressable>
      </ScrollView>
    </Modal>}
  </>);
}

const s = StyleSheet.create({
  button: { backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center' },
  link: { fontSize: 17, fontWeight: '700', color: '#0F5C55' },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14, fontSize: 16, color: '#14201E' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#F4F7F6' },
  on: { backgroundColor: '#0F5C55' },
  soft: { color: '#5B6B68' },
  row: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { fontWeight: '700', color: '#14201E' },
  hit: { color: '#0F5C55' },
});
