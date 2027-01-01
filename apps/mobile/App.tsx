import { useEffect, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AddCategory from './src/AddCategory';
import AccountForm from './src/AccountForm';
import TransferForm from './src/TransferForm';
import DateStepper, { today } from './src/DateStepper';
import * as store from './src/db/store';
import { formatTaka, parseAmount } from './src/domain/ledger';

const C = { teal: '#0F5C55', gold: '#F2B134', bg: '#F4F7F6', ink: '#14201E', soft: '#5B6B68', red: '#B3412E' };
type Kind = 'expense' | 'income';

function Home() {
  const [accounts, setAccounts] = useState<store.Account[]>([]);
  const [rows, setRows] = useState<store.Row[]>([]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [amount, setAmount] = useState('');
  const [money, setMoney] = useState('');
  const [category, setCategory] = useState('');
  const [moving, setMoving] = useState<store.Row | 'new' | null>(null);
  const [date, setDate] = useState(today());
  const [editId, setEditId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<store.Account | 'new' | null>(null);

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const load = async () => { setAccounts(await store.accounts()); setRows(await store.recent()); };
  useEffect(() => { store.open().then(load).catch(fail); }, []);

  const wallets = accounts.filter(a => a.class === 'asset');
  const total = wallets.reduce((s, a) => s + a.balance, 0);
  const value = parseAmount(amount);
  const ready = !!value && !!money && !!category && !busy;

  const start = (k: Kind) => { setKind(k); setEditId(undefined); setDate(today()); setAmount(''); setCategory(''); setMoney(money || wallets[0]?.id || ''); };
  const edit = (r: store.Row) => {
    if (r.type === 'transfer') return setMoving(r);
    setKind(r.type); setEditId(r.id); setDate(r.date); setAmount(String(r.amount / 100));
    setMoney(r.moneyId); setCategory(r.categoryId ?? '');
  };
  const save = async () => {
    if (!ready || !kind) return;
    setBusy(true);
    try { await store.add(kind, money, category, value, date, editId); setKind(null); await load(); }
    catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  const remove = (id: string) => Alert.alert('Remove this entry?', 'Balances will be updated.', [
    { text: 'Keep' },
    { text: 'Remove', style: 'destructive', onPress: () => { setKind(null); store.voidTxn(id).then(load).catch(fail); } },
  ]);

  const chips = (list: store.Account[], chosen: string, pick: (id: string) => void) => (
    <View style={s.wrap}>{list.map(a => (
      <Pressable key={a.id} onPress={() => pick(a.id)} style={[s.chip, chosen === a.id && s.chipOn]}>
        <Text style={{ color: chosen === a.id ? '#fff' : C.ink }}>{a.name}</Text>
      </Pressable>))}
    </View>);

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar barStyle="dark-content" />
      <FlatList
        data={rows}
        keyExtractor={r => r.id}
        contentContainerStyle={{ padding: 20, gap: 10 }}
        ListHeaderComponent={<View style={{ gap: 14, marginTop: 24 }}>
          <Text style={s.brand}>HisabNest</Text>
          <View style={s.card}>
            <Text style={s.cardSoft}>You have</Text>
            <Text style={s.total}>{formatTaka(total)}</Text>
            {wallets.map(w => (
              <Pressable key={w.id} onPress={() => setEditing(w)} style={[s.line, { paddingVertical: 6 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardSoft}>{w.name}</Text>
                  {!!(w.kind || w.number) && <Text style={s.sub}>{[w.kind, w.number && '••' + w.number.slice(-4)].filter(Boolean).join(' · ')}</Text>}
                </View>
                <Text style={s.cardSoft}>{formatTaka(w.balance)}</Text>
              </Pressable>))}
            <Pressable onPress={() => setEditing('new')} style={{ paddingTop: 10 }}><Text style={{ color: C.gold, fontWeight: '700' }}>+ Add account</Text></Pressable>
          </View>
          <Pressable onPress={() => setMoving('new')} style={[s.row, { alignItems: 'center' }]}><Text style={[s.h, { color: C.teal }]}>⇄ Move between accounts</Text></Pressable>
          <Text style={s.h}>Recent</Text>
        </View>}
        ListEmptyComponent={<Text style={{ color: C.soft }}>Nothing yet. Tap “Money out” to add your first expense.</Text>}
        renderItem={({ item }) => (
          <Pressable onPress={() => edit(item)} onLongPress={() => remove(item.id)} style={[s.row, s.line]}>
            <View><Text style={s.h}>{item.category}</Text><Text style={{ color: C.soft }}>{item.account} · {item.date}</Text></View>
            <Text style={[s.h, { color: item.type === 'income' ? C.teal : item.type === 'transfer' ? C.ink : C.red }]}>{item.type === 'income' ? '+' : item.type === 'transfer' ? '' : '−'}{formatTaka(item.amount)}</Text>
          </Pressable>)}
      />
      <View style={s.bar}>
        <Pressable style={[s.btn, { backgroundColor: C.gold }]} onPress={() => start('expense')}><Text style={s.h}>− Money out</Text></Pressable>
        <Pressable style={[s.btn, { backgroundColor: C.teal }]} onPress={() => start('income')}><Text style={[s.h, { color: '#fff' }]}>+ Money in</Text></Pressable>
      </View>
      {editing && <AccountForm account={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load().catch(fail); }} />}
      {moving && <TransferForm wallets={wallets} row={moving === 'new' ? null : moving} onClose={() => setMoving(null)}
        onSaved={() => { setMoving(null); load().catch(fail); }} />}
      <Modal visible={!!kind} animationType="slide" transparent onRequestClose={() => setKind(null)}>
        <KeyboardAvoidingView behavior="padding" style={s.shade}>
          <ScrollView style={s.sheet} contentContainerStyle={{ padding: 22, gap: 12 }} keyboardShouldPersistTaps="handled">
            <Text style={s.h}>{kind === 'income' ? 'Money in' : 'Money out'}</Text>
            <TextInput autoFocus={!editId} keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.input} />
            <Text style={{ color: C.soft }}>{kind === 'income' ? 'Into' : 'Paid from'}</Text>
            {chips(wallets, money, setMoney)}
            <Text style={{ color: C.soft }}>For</Text>
            {chips(accounts.filter(a => a.class === kind), category, setCategory)}
            {!!kind && <AddCategory key={kind} kind={kind} onAdded={id => load().then(() => setCategory(id)).catch(fail)} />}
            <DateStepper value={date} onChange={setDate} />
            {!!editId && <Pressable onPress={() => remove(editId)} style={{ alignItems: 'center' }}><Text style={{ color: C.red }}>Remove this entry</Text></Pressable>}
            <Pressable disabled={!ready} onPress={save} style={[s.save, !ready && { opacity: 0.4 }]}><Text style={[s.h, { color: '#fff' }]}>Save</Text></Pressable>
            <Pressable onPress={() => setKind(null)} style={{ padding: 12, alignItems: 'center' }}><Text style={{ color: C.soft }}>Cancel</Text></Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  brand: { fontSize: 24, fontWeight: '800', color: C.teal },
  card: { backgroundColor: C.teal, borderRadius: 24, padding: 22, gap: 6 },
  cardSoft: { color: '#D5ECE8' },
  total: { color: '#fff', fontSize: 36, fontWeight: '800', marginBottom: 8 },
  sub: { color: '#9CC7C0', fontSize: 12 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h: { fontSize: 17, fontWeight: '700', color: C.ink },
  row: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  bar: { flexDirection: 'row', gap: 12, padding: 16, paddingBottom: 12 },
  btn: { flex: 1, borderRadius: 16, padding: 18, alignItems: 'center' },
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' },
  sheet: { maxHeight: '90%', flexGrow: 0, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  input: { fontSize: 40, fontWeight: '800', color: C.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99, backgroundColor: C.bg },
  chipOn: { backgroundColor: C.teal },
  save: { backgroundColor: C.teal, borderRadius: 16, padding: 16, alignItems: 'center' },
});
export default function App() { return <SafeAreaProvider><Home /></SafeAreaProvider>; }
