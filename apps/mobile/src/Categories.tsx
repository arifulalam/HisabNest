import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import Screen from './Screen';
import { guard, leave } from './guard';

type Category = { id: string; name: string; kind: 'expense' | 'income'; archived: number };
const connect = () => SQLite.openDatabaseAsync('hisabnest.db');

/** Rename or hide categories. Hiding keeps old records and reports as they are. */
export default function Categories({ onBack, onChanged }: { onBack: () => void; onChanged: () => Promise<void> }) {
  const [list, setList] = useState<Category[]>([]);
  const [chosen, setChosen] = useState('');
  const [name, setName] = useState('');

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const load = async () => setList(await (await connect()).getAllAsync<Category>(
    "SELECT id, name, class AS kind, archived FROM account WHERE class IN ('expense','income') ORDER BY archived, rowid"));
  useEffect(() => { load().catch(fail); }, []);

  const current = list.find(c => c.id === chosen);
  const dirty = !!current && name !== current.name;
  useEffect(() => { guard.dirty = dirty; return () => { guard.dirty = false; }; }, [dirty]);

  const change = async (sql: string, value: string | number) => {
    try {
      await (await connect()).runAsync(sql, value, chosen);
      setChosen('');
      await load(); await onChanged();
    } catch (e) { fail(e); }
  };
  const rename = () => {
    const next = name.trim();
    if (!next) return Alert.alert('Please enter a name');
    if (list.some(c => c.id !== chosen && c.kind === current?.kind && c.name.toLowerCase() === next.toLowerCase()))
      return Alert.alert('That name is already used');
    change('UPDATE account SET name=? WHERE id=?', next);
  };

  const section = (kind: Category['kind'], title: string) => (
    <View style={{ gap: 8 }}>
      <Text style={s.title}>{title}</Text>
      {list.filter(c => c.kind === kind).map(c => (
        <Pressable key={c.id} onPress={() => { if (c.id !== chosen) leave(() => { setChosen(c.id); setName(c.name); }); }} style={s.row}>
          <Text style={{ color: c.archived ? '#8A9996' : '#14201E', fontWeight: '700' }}>{c.name}{c.archived ? ' (hidden)' : ''}</Text>
          {chosen === c.id && <View style={{ gap: 10 }}>
            <TextInput value={name} onChangeText={setName} style={s.input} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Pressable onPress={() => change('UPDATE account SET archived=? WHERE id=?', c.archived ? 0 : 1)} style={{ paddingVertical: 8 }}>
                <Text style={{ color: '#B3412E', fontWeight: '700' }}>{c.archived ? 'Show again' : 'Hide'}</Text>
              </Pressable>
              <Pressable onPress={rename} style={s.save}><Text style={{ color: '#fff', fontWeight: '700' }}>Save name</Text></Pressable>
            </View>
          </View>}
        </Pressable>))}
    </View>);

  return (
    <Screen title="Categories" onBack={() => leave(onBack)}>
      <Text style={{ color: '#5B6B68' }}>Tap a category to rename or hide it. Add new ones while recording money in or out.</Text>
      {section('expense', 'Money out')}
      {section('income', 'Money in')}
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 17, fontWeight: '800', color: '#14201E' },
  row: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 10 },
  input: { backgroundColor: '#fff', borderRadius: 12, padding: 12, color: '#14201E' },
  save: { backgroundColor: '#0F5C55', borderRadius: 12, paddingHorizontal: 18, paddingVertical: 8 },
});
