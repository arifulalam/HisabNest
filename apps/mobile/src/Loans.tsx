import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateStepper, { today } from './DateStepper';
import * as store from './db/store';
import { LoanRow, loanHistory, saveLoan } from './db/loans';
import { formatTaka, parseAmount } from './domain/ledger';

const owes = (balance: number) => balance > 0 ? `owes you ${formatTaka(balance)}` : balance < 0 ? `you owe ${formatTaka(-balance)}` : 'settled';

export default function Loans({ wallets, onChanged }: { wallets: store.Account[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<store.Account[]>([]);
  const [person, setPerson] = useState('');
  const [history, setHistory] = useState<LoanRow[]>([]);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [wallet, setWallet] = useState('');
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const refresh = async (id: string) => {
    setPeople((await store.accounts()).filter(a => a.subtype === 'loan'));
    setHistory(id ? await loanHistory(id) : []);
  };
  const pick = (id: string) => { setPerson(id); setName(''); refresh(id).catch(fail); };
  const show = () => { setOpen(true); setAmount(''); setDate(today()); setWallet(wallet || wallets[0]?.id || ''); pick(''); };

  const value = parseAmount(amount);
  const ready = !!value && !!wallet && !!(person || name.trim()) && !busy;
  const save = async (direction: 'gave' | 'received') => {
    if (!ready) return;
    setBusy(true);
    try {
      await saveLoan(direction, person, name.trim(), wallet, value, date);
      setAmount(''); setName(''); setPerson('');
      await refresh(''); await onChanged();
    } catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  const remove = (id: string) => Alert.alert('Remove this record?', 'Balances will be updated.', [
    { text: 'Keep' },
    { text: 'Remove', style: 'destructive', onPress: () => { store.voidTxn(id).then(() => refresh(person)).then(onChanged).catch(fail); } },
  ]);

  const chip = (id: string, label: string, chosen: string, choose: (id: string) => void) => (
    <Pressable key={id} onPress={() => choose(id)} style={[s.chip, chosen === id && s.on]}>
      <Text style={{ color: chosen === id ? '#fff' : '#14201E' }}>{label}</Text>
    </Pressable>);

  return (<>
    <Pressable onPress={show} style={s.button}><Text style={s.link}>🤝 Lend and borrow</Text></Pressable>
    {open && <Modal animationType="slide" transparent onRequestClose={() => setOpen(false)}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <ScrollView style={s.sheet} contentContainerStyle={{ padding: 22, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>Lend and borrow</Text>
          <Text style={s.label}>Who? Tap a name, or type a new one</Text>
          <View style={s.wrap}>{people.map(p => chip(p.id, `${p.name} · ${owes(p.balance)}`, person, pick))}</View>
          <TextInput placeholder="New name" value={name} onChangeText={v => { setName(v); setPerson(''); setHistory([]); }} style={s.input} />
          <TextInput keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.big} />
          <Text style={s.label}>Account used</Text>
          <View style={s.wrap}>{wallets.map(w => chip(w.id, w.name, wallet, setWallet))}</View>
          <DateStepper value={date} onChange={setDate} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable disabled={!ready} onPress={() => save('gave')} style={[s.action, { backgroundColor: '#F2B134' }, !ready && s.off]}><Text style={s.title}>I gave</Text></Pressable>
            <Pressable disabled={!ready} onPress={() => save('received')} style={[s.action, { backgroundColor: '#0F5C55' }, !ready && s.off]}><Text style={[s.title, { color: '#fff' }]}>I received</Text></Pressable>
          </View>
          {history.map(h => (
            <Pressable key={h.id} onLongPress={() => remove(h.id)} style={s.row}>
              <Text style={s.label}>{h.date} · {h.wallet}</Text>
              <Text style={{ color: '#14201E' }}>{h.amount > 0 ? 'Gave' : 'Received'} {formatTaka(Math.abs(h.amount))}</Text>
            </Pressable>))}
          {history.length > 0 && <Text style={s.label}>Long-press a record to remove it.</Text>}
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
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 12, fontSize: 16, color: '#14201E' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#F4F7F6' },
  on: { backgroundColor: '#0F5C55' },
  off: { opacity: 0.4 },
  action: { flex: 1, borderRadius: 16, padding: 16, alignItems: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
});
