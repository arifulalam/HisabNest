import { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, FlatList, KeyboardAvoidingView, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AccountForm from './src/AccountForm';
import EntryForm from './src/EntryForm';
import Extras from './src/Extras';
import Search from './src/Search';
import Tab from './src/Tab';
import TransferForm from './src/TransferForm';
import * as store from './src/db/store';
import { recent } from './src/db/items';
import { formatTaka } from './src/domain/ledger';

const C = { teal: '#0F5C55', gold: '#F2B134', bg: '#F4F7F6', ink: '#14201E', soft: '#5B6B68', red: '#B3412E' };
type Kind = 'expense' | 'income';
type Place = 'home' | 'transfer' | 'search' | 'menu' | 'account' | Kind;

function Home() {
  const [accounts, setAccounts] = useState<store.Account[]>([]);
  const [rows, setRows] = useState<store.Row[]>([]);
  const [place, setPlace] = useState<Place>('home');
  const [opened, setOpened] = useState<store.Row | null>(null); // the entry being edited
  const [account, setAccount] = useState<store.Account | null>(null); // the account being edited
  const list = useRef<FlatList<store.Row>>(null);
  const dirty = useRef(false); // true while the open screen has unsaved changes

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const load = async () => { setAccounts(await store.accounts()); setRows(await recent()); };
  useEffect(() => { store.open().then(load).catch(fail); }, []);

  const show = (next: Place, row: store.Row | null = null) => { dirty.current = false; setOpened(row); setPlace(next); };
  /** Leaves the open screen, asking first if something would be lost. */
  const go = (next: Place, row: store.Row | null = null) => {
    if (!dirty.current) return show(next, row);
    Alert.alert('Discard changes?', 'What you entered has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => show(next, row) },
    ]);
  };
  /** Tapping the open tab again closes it. */
  const tab = (next: Place) => go(place === next ? 'home' : next);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (place === 'home') return false;
      go('home');
      return true;
    });
    return () => sub.remove();
  }, [place]);
  const done = () => { show('home'); load().catch(fail); };
  const setDirty = (d: boolean) => { dirty.current = d; };

  const wallets = accounts.filter(a => a.class === 'asset');
  const total = wallets.reduce((s, a) => s + a.balance, 0);

  const openAccount = (a: store.Account | null) => { setAccount(a); go('account'); };
  const edit = (r: store.Row) => go(r.type, r);
  const remove = (id: string) => Alert.alert('Remove this entry?', 'Balances will be updated.', [
    { text: 'Keep' },
    { text: 'Remove', style: 'destructive', onPress: () => { store.voidTxn(id).then(done).catch(fail); } },
  ]);

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {place === 'transfer' ? <TransferForm key={opened?.id ?? 'new'} wallets={wallets} row={opened} onBack={() => go('home')} onSaved={done} onDirty={setDirty} />
          : place === 'expense' || place === 'income' ? <EntryForm key={opened?.id ?? place} kind={place} row={opened} accounts={accounts} onNewCategory={load}
            onBack={() => go('home')} onSaved={done} onRemove={remove} onDirty={setDirty} />
          : place === 'account' ? <AccountForm key={account?.id ?? 'new'} account={account} onBack={() => go('home')} onSaved={done} onDirty={setDirty} />
          : place === 'search' ? <Search onBack={() => go('home')} />
          : place === 'menu' ? <Extras wallets={wallets} onChanged={load} onBack={() => go('home')} />
          : <>
            <FlatList
              ref={list}
              data={rows}
              keyExtractor={r => r.id}
              contentContainerStyle={{ padding: 20, gap: 10 }}
              ListHeaderComponent={<View style={{ gap: 14 }}>
                <Text style={s.brand}>HisabNest</Text>
                <View style={s.card}>
                  <Text style={s.cardSoft}>You have</Text>
                  <Text style={s.total}>{formatTaka(total)}</Text>
                  {wallets.map(w => (
                    <Pressable key={w.id} onPress={() => openAccount(w)} style={[s.line, { paddingVertical: 6 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.cardSoft}>{w.name}</Text>
                        {!!(w.kind || w.number) && <Text style={s.sub}>{[w.kind, w.number && '••' + w.number.slice(-4)].filter(Boolean).join(' · ')}</Text>}
                      </View>
                      <Text style={s.cardSoft}>{formatTaka(w.balance)}</Text>
                    </Pressable>))}
                  <Pressable onPress={() => openAccount(null)} style={{ paddingTop: 10 }}><Text style={{ color: C.gold, fontWeight: '700' }}>+ Add account</Text></Pressable>
                </View>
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
              <Pressable style={[s.btn, { backgroundColor: C.gold }]} onPress={() => go('expense')}><Text style={s.h}>− Money out</Text></Pressable>
              <Pressable style={[s.btn, { backgroundColor: C.teal }]} onPress={() => go('income')}><Text style={[s.h, { color: '#fff' }]}>+ Money in</Text></Pressable>
            </View>
          </>}
      </KeyboardAvoidingView>
      <View style={s.nav}>
        <Tab icon="🏠" label="Home" active={place === 'home'} onPress={() => place === 'home' ? list.current?.scrollToOffset({ offset: 0 }) : go('home')} />
        <Tab icon="⇄" label="Transfer" active={place === 'transfer'} onPress={() => tab('transfer')} />
        <Tab icon="🔍" label="Search" active={place === 'search'} onPress={() => tab('search')} />
        <Tab icon="☰" label="Menu" active={place === 'menu'} onPress={() => tab('menu')} />
      </View>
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
  bar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  btn: { flex: 1, borderRadius: 16, padding: 14, alignItems: 'center' },
  nav: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#E1E8E6' },
});
export default function App() { return <SafeAreaProvider><Home /></SafeAreaProvider>; }
