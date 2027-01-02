import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import AccountDropdown from './AccountDropdown';
import DateStepper, { today } from './DateStepper';
import Screen from './Screen';
import * as store from './db/store';
import { formatTaka } from './domain/ledger';
import { statement, STATEMENT_SQL } from './domain/statement';

type Row = { id: string; date: string; type: string; note: string | null; amount: number; other: string | null };

export default function Statement({ wallets, onBack }: { wallets: store.Account[]; onBack: () => void }) {
  const [account, setAccount] = useState(wallets[0]?.id ?? '');
  const [from, setFrom] = useState(today().slice(0, 8) + '01');
  const [to, setTo] = useState(today());
  const [all, setAll] = useState<Row[]>([]);

  useEffect(() => {
    const load = async () => {
      const db = await SQLite.openDatabaseAsync('hisabnest.db');
      setAll(await db.getAllAsync<Row>(STATEMENT_SQL, account));
    };
    load().catch(e => Alert.alert('Could not load the statement', String(e)));
  }, [account]);

  const r = statement(all, from, to);
  const total = (label: string, value: number) => (
    <View style={s.line}><Text style={s.soft}>{label}</Text><Text style={s.white}>{formatTaka(value)}</Text></View>);

  return (
    <Screen title="Account statement" onBack={onBack}>
      <AccountDropdown label="Account" accounts={wallets} value={account} onChange={setAccount} />
      <Text>From</Text>
      <DateStepper value={from} onChange={v => { setFrom(v); if (v > to) setTo(v); }} />
      <Text>To</Text>
      <DateStepper value={to} onChange={v => { setTo(v); if (v < from) setFrom(v); }} />
      <View style={s.card}>
        {total('Balance before', r.before)}{total('Money in', r.moneyIn)}{total('Money out', r.moneyOut)}{total('Balance at end', r.after)}
      </View>
      {!r.rows.length && <Text>Nothing in these dates.</Text>}
      {r.rows.map(row => (
        <View key={row.id} style={s.row}>
          <View style={s.line}>
            <Text style={{ fontWeight: '700', flex: 1 }}>{row.type === 'opening' ? 'Starting balance' : row.other}</Text>
            <Text style={{ fontWeight: '700', color: row.amount > 0 ? '#0F5C55' : '#B3412E' }}>{row.amount > 0 ? '+' : '−'}{formatTaka(Math.abs(row.amount))}</Text>
          </View>
          <Text style={{ color: '#5B6B68' }}>{row.date}{row.note ? `, ${row.note}` : ''}</Text>
        </View>))}
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#0F5C55', borderRadius: 18, padding: 18, gap: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  soft: { color: '#D5ECE8' },
  white: { color: '#fff', fontWeight: '700' },
  row: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 2 },
});
