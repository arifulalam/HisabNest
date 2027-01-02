import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { today } from './DateStepper';
import Screen from './Screen';
import { formatTaka } from './domain/ledger';
import { REPORT_SQL, shiftMonth } from './domain/reports';

type Line = { kind: 'income' | 'expense'; name: string; total: number };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Reports({ onBack }: { onBack: () => void }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const [lines, setLines] = useState<Line[]>([]);

  useEffect(() => {
    const load = async () => {
      const db = await SQLite.openDatabaseAsync('hisabnest.db');
      setLines(await db.getAllAsync<Line>(REPORT_SQL, month));
    };
    load().catch(e => Alert.alert('Could not load the report', String(e)));
  }, [month]);

  const sum = (kind: string) => lines.filter(l => l.kind === kind).reduce((a, l) => a + l.total, 0);
  const income = sum('income'), spent = sum('expense');

  const section = (kind: 'expense' | 'income', title: string, colour: string) => {
    const list = lines.filter(l => l.kind === kind);
    const all = sum(kind);
    return (
      <View style={{ gap: 10 }}>
        <Text style={s.title}>{title}</Text>
        {!list.length && <Text style={s.label}>Nothing this month.</Text>}
        {list.map(l => (
          <View key={l.name} style={{ gap: 4 }}>
            <View style={s.line}><Text style={s.text}>{l.name} · {Math.round((l.total / all) * 100)}%</Text><Text style={s.text}>{formatTaka(l.total)}</Text></View>
            <View style={s.track}><View style={{ height: 10, borderRadius: 5, backgroundColor: colour, width: `${(l.total / list[0].total) * 100}%` }} /></View>
          </View>))}
      </View>);
  };

  const arrow = (label: string, by: number) => (
    <Pressable onPress={() => setMonth(shiftMonth(month, by))} style={{ paddingHorizontal: 20 }}><Text style={s.arrow}>{label}</Text></Pressable>);

  return (
    <Screen title="Monthly report" onBack={onBack}>
      <View style={s.line}>{arrow('‹', -1)}<Text style={s.title}>{MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}</Text>{arrow('›', 1)}</View>
      <View style={s.card}>
        <Text style={s.soft}>Money in: {formatTaka(income)}</Text>
        <Text style={s.soft}>Money out: {formatTaka(spent)}</Text>
        <Text style={s.total}>{income >= spent ? 'Saved' : 'Overspent'} {formatTaka(Math.abs(income - spent))}</Text>
      </View>
      {section('expense', 'Where it went', '#F2B134')}
      {section('income', 'Where it came from', '#0F5C55')}
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: '#14201E' },
  label: { color: '#5B6B68' },
  text: { color: '#14201E' },
  arrow: { fontSize: 30, color: '#0F5C55' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: { backgroundColor: '#0F5C55', borderRadius: 20, padding: 20, gap: 6 },
  soft: { color: '#D5ECE8', fontSize: 16 },
  total: { color: '#fff', fontSize: 24, fontWeight: '800' },
  track: { backgroundColor: '#F4F7F6', borderRadius: 5 },
});
