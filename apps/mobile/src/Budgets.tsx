import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { today } from './DateStepper';
import Screen from './Screen';
import { budgetDb } from './db/budget';
import { formatTaka, parseAmount } from './domain/ledger';
import { REPORT_SQL } from './domain/reports';
import { guard, leave } from './guard';

type Line = { id: string; name: string; limit: number | null; spent: number };
const asText = (limit: number | null | undefined) => limit ? String(limit / 100) : '';

export default function Budgets({ onBack }: { onBack: () => void }) {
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
  useEffect(() => { load().catch(fail); }, []);

  const dirty = !!chosen && text !== asText(lines.find(l => l.id === chosen)?.limit);
  useEffect(() => { guard.dirty = dirty; return () => { guard.dirty = false; }; }, [dirty]);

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

  return (
    <Screen title="Budgets" onBack={() => leave(onBack)}>
      <Text style={s.soft}>This month. Tap a category to set its limit, or leave it empty to remove.</Text>
      {lines.map(l => {
        const over = !!l.limit && l.spent > l.limit;
        return (
          <Pressable key={l.id} onPress={() => { if (l.id !== chosen) leave(() => { setChosen(l.id); setText(asText(l.limit)); }); }} style={s.row}>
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
    </Screen>
  );
}

const s = StyleSheet.create({
  soft: { color: '#5B6B68' },
  name: { fontWeight: '700', color: '#14201E' },
  row: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { backgroundColor: '#fff', borderRadius: 5 },
  input: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, color: '#14201E' },
  save: { backgroundColor: '#0F5C55', borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' },
});
