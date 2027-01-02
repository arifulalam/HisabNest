import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import AccountDropdown from './AccountDropdown';
import DateStepper, { today } from './DateStepper';
import * as store from './db/store';
import { LoanRow, loanHistory, saveLoan, saveNote } from './db/loans';
import { formatTaka, parseAmount } from './domain/ledger';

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

export default function Loans({ wallets, onChanged }: { wallets: store.Account[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [person, setPerson] = useState('');
  const [history, setHistory] = useState<LoanRow[]>([]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [wallet, setWallet] = useState('');
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState('');
  const [newNote, setNewNote] = useState('');

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const refresh = async (id: string) => {
    setPeople(await loadPeople());
    setHistory(id ? await loanHistory(id) : []);
  };
  const pick = (id: string) => { setPerson(id); setName(''); setEditing(''); refresh(id).catch(fail); };
  const show = () => { setOpen(true); setAmount(''); setNote(''); setDate(today()); setWallet(wallet || wallets[0]?.id || ''); pick(''); };

  const value = parseAmount(amount);
  const ready = !!value && !!wallet && !!(person || name.trim()) && !!note.trim() && !busy;
  const save = async (direction: 'gave' | 'received') => {
    if (!ready) return;
    setBusy(true);
    try {
      await saveLoan(direction, person, name.trim(), wallet, value, date, note.trim());
      setAmount(''); setNote(''); setName(''); setPerson('');
      await onChanged(); await refresh('');
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  const updateNote = () => saveNote(editing, newNote.trim()).then(() => { setEditing(''); return refresh(person); }).catch(fail);
  const remove = (id: string) => Alert.alert('Remove this record?', 'Balances will be updated.', [
    { text: 'Keep' },
    { text: 'Remove', style: 'destructive', onPress: () => { store.voidTxn(id).then(onChanged).then(() => refresh(person)).catch(fail); } },
  ]);

  const toReceive = people.reduce((sum, p) => sum + Math.max(0, p.gave - p.received), 0);
  const toPay = people.reduce((sum, p) => sum + Math.max(0, p.received - p.gave), 0);
  // History is newest first, so each balance is today's balance minus the newer records.
  const chosen = people.find(p => p.id === person);
  let running = chosen ? chosen.gave - chosen.received : 0;

  return (<>
    <Pressable onPress={show} style={s.button}><Text style={s.link}>🤝 Lend and borrow</Text></Pressable>
    {open && <Modal animationType="slide" transparent onRequestClose={() => setOpen(false)}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <ScrollView style={s.sheet} contentContainerStyle={{ padding: 22, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>Lend and borrow</Text>
          <Text style={s.label}>To receive {formatTaka(toReceive)} · To pay {formatTaka(toPay)}</Text>
          {people.map(p => (
            <Pressable key={p.id} onPress={() => pick(p.id)} style={[s.card, person === p.id && s.selected]}>
              <View style={s.line}><Text style={s.name}>{p.name}</Text><Text style={s.name}>{status(p.gave - p.received)}</Text></View>
              <Text style={s.label}>Gave {formatTaka(p.gave)} · Received {formatTaka(p.received)}</Text>
            </Pressable>))}
          <TextInput placeholder="Or add a new person" value={name} onChangeText={v => { setName(v); setPerson(''); setHistory([]); }} style={s.input} />
          <TextInput keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.big} />
          <TextInput placeholder="Note / reason (e.g. Medicine, Shop capital)" value={note} onChangeText={setNote} multiline style={s.input} />
          <AccountDropdown label="Money account used" accounts={wallets} value={wallet} onChange={setWallet} />
          <DateStepper value={date} onChange={setDate} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable disabled={!ready} onPress={() => save('gave')} style={[s.action, { backgroundColor: '#F2B134' }, !ready && s.off]}><Text style={s.title}>I gave</Text></Pressable>
            <Pressable disabled={!ready} onPress={() => save('received')} style={[s.action, { backgroundColor: '#0F5C55' }, !ready && s.off]}><Text style={[s.title, { color: '#fff' }]}>I received</Text></Pressable>
          </View>
          {!ready && !busy && <Text style={s.label}>Person, amount and note are needed.</Text>}
          {history.map(h => {
            const after = running;
            running -= h.amount;
            return (
              <Pressable key={h.id} onPress={() => { setEditing(h.id); setNewNote(h.note ?? ''); }} onLongPress={() => remove(h.id)} style={s.row}>
                <View style={s.line}><Text style={s.name}>{h.amount > 0 ? 'Gave' : 'Received'} {formatTaka(Math.abs(h.amount))}</Text><Text style={s.label}>{status(after)}</Text></View>
                <Text style={s.label}>{h.date} · {h.wallet}</Text>
                {editing === h.id ? <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput autoFocus value={newNote} onChangeText={setNewNote} style={[s.input, { flex: 1 }]} />
                  <Pressable onPress={updateNote} style={{ justifyContent: 'center' }}><Text style={s.link}>Save</Text></Pressable>
                </View> : <Text style={{ color: '#14201E' }}>{h.note || 'No note yet'}</Text>}
              </Pressable>);
          })}
          {history.length > 0 && <Text style={s.label}>Tap a record to change its note. Long-press to remove it.</Text>}
          <Pressable onPress={() => setOpen(false)} style={{ padding: 12, alignItems: 'center' }}><Text style={s.label}>Close</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>}
  </>);
}

const s = StyleSheet.create({
  button: { backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center' },
  link: { fontSize: 17, fontWeight: '700', color: '#0F5C55' },
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' },
  sheet: { maxHeight: '90%', flexGrow: 0, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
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
