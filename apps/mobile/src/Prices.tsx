import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import Screen from './Screen';
import { formatTaka } from './domain/ledger';
import { ItemPrice, priceHistory, Purchase } from './domain/prices';

export default function Prices({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<ItemPrice[]>([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('');

  useEffect(() => {
    const load = async () => {
      const db = await SQLite.openDatabaseAsync('hisabnest.db');
      setItems(priceHistory(await db.getAllAsync<Purchase>(
        `SELECT l.description AS name, l.unit, l.unit_price_minor AS unitPrice, l.total_minor AS total, t.txn_date AS date
         FROM txn_line l JOIN txn t ON t.id=l.txn_id
         WHERE t.status='posted' AND t.type='expense' AND l.description IS NOT NULL
         ORDER BY t.txn_date DESC, t.occurred_at DESC`)));
    };
    load().catch(e => Alert.alert('Could not load prices', String(e)));
  }, []);

  const found = items.filter(i => i.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <Screen title="Item prices" onBack={onBack}>
      <TextInput placeholder="Find an item" value={query} onChangeText={setQuery} style={s.input} />
      {!items.length && <Text style={s.soft}>Add items while recording Money out, and their prices appear here.</Text>}
      {found.map(i => {
        const key = i.name + i.unit;
        const per = i.unit ? ` per ${i.unit}` : '';
        return (
          <Pressable key={key} onPress={() => setOpen(open === key ? '' : key)} style={s.row}>
            <View style={s.line}><Text style={s.name}>{i.name}</Text><Text style={s.name}>{formatTaka(i.history[0].price)}{per}</Text></View>
            <View style={s.line}>
              <Text style={s.soft}>Last bought {i.history[0].date}</Text>
              {i.change !== 0 && <Text style={{ color: i.change > 0 ? '#B3412E' : '#0F5C55' }}>{i.change > 0 ? '▲' : '▼'} {formatTaka(Math.abs(i.change))}</Text>}
            </View>
            {open === key && i.history.map((h, n) => (
              <View key={n} style={s.line}><Text style={s.soft}>{h.date}</Text><Text style={s.soft}>{formatTaka(h.price)}{per}</Text></View>))}
          </Pressable>);
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14, fontSize: 16, color: '#14201E' },
  soft: { color: '#5B6B68' },
  name: { fontWeight: '700', color: '#14201E' },
  row: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 4 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
});
