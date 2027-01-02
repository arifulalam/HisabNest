import { useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import AccountDropdown from './AccountDropdown';
import DateStepper, { today } from './DateStepper';
import Screen from './Screen';
import * as store from './db/store';
import { LoanRow, loanHistory, saveLoan } from './db/loans';
import { formatTaka, parseAmount } from './domain/ledger';
import { guard, leave } from './guard';

/** One account per person: what you gave, what you received, and what is left. */
type Person = { id: string; name: string; gave: number; received: number };

async function loadPeople() {
  const db = await SQLite.openDatabaseAsync('hisabnest.db');
  return db.getAllAsync<Person>(
    `SELECT a.id, a.name,
       COALESCE(SUM(CASE WHEN e.amount_minor>0 THEN e.amount_minor END),0) AS gave,
       COALESCE(-SUM(CASE WHEN e.amount_minor<0 THEN e.amount_minor END),0) AS received
     FROM account a
     LEFT JOIN (SELECT n.account_id, n.amount_minor FROM entry n JOIN txn t ON t.id=n.txn_id WHERE t.status='posted') e ON e.account_id=a.id
     WHERE a.subtype='loan' GROUP BY a.id ORDER BY a.name`);
}
const status = (b: number) => b > 0 ? `Owes you ${formatTaka(b)}` : b < 0 ? `You owe ${formatTaka(-b)}` : 'Settled';

export default function Loans({ wallets, onChanged, onBack }: { wallets: store.Account[]; onChanged: () => Promise<void>; onBack: () => void }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [person, setPerson] = useState('');
  const [history, setHistory] = useState<LoanRow[]>([]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [wallet, setWallet] = useState(wallets[0]?.id ?? '');
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<LoanRow | null>(null);

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const refresh = async (id: string) => {
    setPeople(await loadPeople());
    setHistory(id ? await loanHistory(id) : []);
  };
  const clear = () => { setEditing(null); setAmount(''); setNote(''); setName(''); setDate(today()); };
  const pick = (id: string) => leave(() => { clear(); setPerson(id); refresh(id).catch(fail); });
  const edit = (h: LoanRow) => leave(() => {
    setEditing(h); setAmount(String(Math.abs(h.amount) / 100)); setNote(h.note ?? ''); setWallet(h.walletId); setDate(h.date);
  });

  // Anything changed but not saved triggers the discard warning.
  const dirty = editing
    ? amount !== String(Math.abs(editing.amount) / 100) || note !== (editing.note ?? '') || wallet !== editing.walletId || date !== editing.date
    : !!(amount.trim() || note.trim() || name.trim());
  useEffect(() => { guard.dirty = dirty; return () => { guard.dirty = false; }; }, [dirty]);
  useEffect(() => {
    refresh('').catch(fail);
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { leave(onBack); return true; });
    return () => sub.remove();
  }, []);

  const value = parseAmount(amount);
  const ready = !!value && !!wallet && !!(person || name.trim()) && !!note.trim() && !busy;
  const save = async (direction: 'gave' | 'received') => {
    if (!ready) return;
    setBusy(true);
    try {
      await saveLoan(direction, person, name.trim(), wallet, value, date, note.trim(), editing?.id);
      clear();
      if (!editing) setPerson('');
      await onChanged(); await refresh(editing ? person : '');
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  const remove = (id: string) => Alert.alert('Delete this record?', 'Balances will be updated.', [
    { text: 'Keep' },
    { text: 'Delete', style: 'destructive', onPress: () => { store.voidTxn(id).then(() => { clear(); return onChanged(); }).then(() => refresh(person)).catch(fail); } },
  ]);

  const toReceive = people.reduce((sum, p) => sum + Math.max(0, p.gave - p.received), 0);
  const toPay = people.reduce((sum, p) => sum + Math.max(0, p.received - p.gave), 0);
  // History is newest first, so each balance is today's balance minus the newer records.
  const chosen = people.find(p => p.id === person);
  let running = chosen ? chosen.gave - chosen.received : 0;

  return (
    <Screen title="Lend and borrow" onBack={() => leave(onBack)}>
      <Text style={s.label}>To receive {formatTaka(toReceive)} · To pay {formatTaka(toPay)}</Text>
      {people.map(p => (
        <Pressable key={p.id} onPress={() => pick(p.id)} style={[s.card, person === p.id && s.selected]}>
          <View style={s.line}><Text style={s.name}>{p.name}</Text><Text style={s.name}>{status(p.gave - p.received)}</Text></View>
          <Text style={s.label}>Gave {formatTaka(p.gave)} · Received {formatTaka(p.received)}</Text>
        </Pressable>))}
      {editing
        ? <Text style={s.title}>Editing {chosen?.name}’s record</Text>
        : <TextInput placeholder="Or add a new person" value={name} onChangeText={v => { setName(v); setPerson(''); setHistory([]); }} style={s.input} />}
      <TextInput keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.big} />
      <TextInput placeholder="Note / reason (e.g. Medicine, Shop capital)" value={note} onChangeText={setNote} multiline style={s.input} />
      <AccountDropdown label="Money account used" accounts={wallets} value={wallet} onChange={setWallet} />
      <DateStepper value={date} onChange={setDate} />
      {editing && <Text style={s.label}>Tap “I gave” or “I received” to save your changes.</Text>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable disabled={!ready} onPress={() => save('gave')} style={[s.action, { backgroundColor: '#F2B134' }, !ready && s.off]}><Text style={s.title}>I gave{editing && editing.amount > 0 ? ' ✓' : ''}</Text></Pressable>
        <Pressable disabled={!ready} onPress={() => save('received')} style={[s.action, { backgroundColor: '#0F5C55' }, !ready && s.off]}><Text style={[s.title, { color: '#fff' }]}>I received{editing && editing.amount < 0 ? ' ✓' : ''}</Text></Pressable>
      </View>
      {editing && <View style={s.line}>
        <Pressable onPress={() => remove(editing.id)} style={{ padding: 10 }}><Text style={{ color: '#B3412E', fontWeight: '700' }}>Delete record</Text></Pressable>
        <Pressable onPress={() => leave(clear)} style={{ padding: 10 }}><Text style={s.label}>Cancel editing</Text></Pressable>
      </View>}
      {!ready && !busy && <Text style={s.label}>Person, amount and note are needed.</Text>}
      {history.map(h => {
        const after = running;
        running -= h.amount;
        return (
          <Pressable key={h.id} onPress={() => edit(h)} style={s.row}>
            <View style={s.line}><Text style={s.name}>{h.amount > 0 ? 'Gave' : 'Received'} {formatTaka(Math.abs(h.amount))}</Text><Text style={s.label}>{status(after)}</Text></View>
            <Text style={s.label}>{h.date} · {h.wallet}</Text>
            <Text style={{ color: '#14201E' }}>{h.note || 'No note yet'}</Text>
          </Pressable>);
      })}
      {history.length > 0 && <Text style={s.label}>Tap a record to edit or delete it.</Text>}
    </Screen>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '700', color: '#14201E' },
  big: { fontSize: 36, fontWeight: '800', color: '#14201E' },
  label: { color: '#5B6B68' },
  name: { color: '#14201E', fontWeight: '700' },
  card: { backgroundColor: '#F4F7F6', borderRadius: 14, padding: 14, gap: 4, borderWidth: 2, borderColor: '#F4F7F6' },
  selected: { borderColor: '#0F5C55' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 12, fontSize: 16, color: '#14201E' },
  off: { opacity: 0.4 },
  action: { flex: 1, borderRadius: 16, padding: 16, alignItems: 'center' },
  row: { paddingVertical: 8, gap: 2 },
});
