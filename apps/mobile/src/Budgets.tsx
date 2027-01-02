import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { today } from './DateStepper';
import { budgetDb } from './db/budget';
import { formatTaka, parseAmount } from './domain/ledger';
import { REPORT_SQL } from './domain/reports';

type Line = { id: string; name: string; limit: number | null; spent: number };

export default function Budgets() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [chosen, setChosen] = useState('');
  const [text, setText] = useState('');

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const load = async () => {
    const db = await budgetDb();
    const spent = await db.getAllAsync<{ kind: string; name: string; total: number }>(REPORT_SQL, today().slice(0, 7));
    const list = await db.getAllAsync<{ id: string; name: string; limit: number | null }>(
      `SELECT a.id, a.name, b.limit_minor AS "limit" FROM account a LEFT JOIN budget b ON b.account_id=a.id
       WHERE a.class='expense' AND a.archived=0 ORDER BY b.limit_minor IS NULL, a.rowid`);
    setLines(list.map(c => ({ ...c, spent: spent.find(s => s.kind === 'expense' && s.name === c.name)?.total ?? 0 })));
  };
  const show = () => { setChosen(''); load().then(() => setOpen(true)).catch(fail); };
  const save = async () => {
    const limit = parseAmount(text);
    if (!limit && text.trim()) return Alert.alert('Please check the amount');
    try {
      const db = await budgetDb();
      if (limit) await db.runAsync('INSERT OR REPLACE INTO budget (account_id,limit_minor) VALUES (?,?)', chosen, limit);
      else await db.runAsync('DELETE FROM budget WHERE account_id=?', chosen);
      setChosen('');
      await load();
    } catch (e) { fail(e); }
  };

  return (<>
    <Pressable onPress={show} style={s.button}><Text style={s.link}>🎯 Budgets</Text></Pressable>
    {open && <Modal animationType="slide" onRequestClose={() => setOpen(false)}>
      <ScrollView contentContainerStyle={{ padding: 22, paddingTop: 48, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>This month’s budgets</Text>
        <Text style={s.soft}>Tap a category to set its monthly limit. Leave it empty to remove.</Text>
        {lines.map(l => {
          const over = !!l.limit && l.spent > l.limit;
          return (
            <Pressable key={l.id} onPress={() => { setChosen(l.id); setText(l.limit ? String(l.limit / 100) : ''); }} style={s.row}>
              <View style={s.line}><Text style={s.name}>{l.name}</Text><Text style={s.soft}>{formatTaka(l.spent)}{l.limit ? ` of ${formatTaka(l.limit)}` : ''}</Text></View>
              {!!l.limit && <>
                <View style={s.track}><View style={{ height: 10, borderRadius: 5, backgroundColor: over ? '#B3412E' : '#0F5C55', width: `${Math.min(100, (l.spent / l.limit) * 100)}%` }} /></View>
                <Text style={{ color: over ? '#B3412E' : '#5B6B68' }}>{over ? `Over by ${formatTaka(l.spent - l.limit)}` : `${formatTaka(l.limit - l.spent)} left`}</Text>
              </>}
              {chosen === l.id && <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput autoFocus keyboardType="decimal-pad" placeholder="Monthly limit ৳" value={text} onChangeText={setText} style={s.input} />
                <Pressable onPress={save} style={s.save}><Text style={{ color: '#fff', fontWeight: '700' }}>Save</Text></Pressable>
              </View>}
            </Pressable>);
        })}
        <Pressable onPress={() => setOpen(false)} style={{ padding: 16, alignItems: 'center' }}><Text style={s.link}>Close</Text></Pressable>
      </ScrollView>
    </Modal>}
  </>);
}

const s = StyleSheet.create({
  button: { backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center' },
  link: { fontSize: 17, fontWeight: '700', color: '#0F5C55' },
  title: { fontSize: 20, fontWeight: '800', color: '#14201E' },
  soft: { color: '#5B6B68' },
  name: { fontWeight: '700', color: '#14201E' },
  row: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { backgroundColor: '#fff', borderRadius: 5 },
  input: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, color: '#14201E' },
  save: { backgroundColor: '#0F5C55', borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
});
