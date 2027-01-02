import { useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, FlatList, KeyboardAvoidingView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AccountForm from './src/AccountForm';
import EntryForm from './src/EntryForm';
import Extras from './src/Extras';
import HomeScreen from './src/HomeScreen';
import Search from './src/Search';
import Tab from './src/Tab';
import TransferForm from './src/TransferForm';
import * as store from './src/db/store';
import { hiddenAccounts } from './src/db/accounts';
import { recent } from './src/db/items';

type Kind = 'expense' | 'income';
type Place = 'home' | 'transfer' | 'search' | 'menu' | 'account' | Kind;

function Main() {
  const [accounts, setAccounts] = useState<store.Account[]>([]);
  const [rows, setRows] = useState<store.Row[]>([]);
  const [place, setPlace] = useState<Place>('home');
  const [opened, setOpened] = useState<store.Row | null>(null); // the entry being edited
  const [account, setAccount] = useState<store.Account | null>(null); // the account being edited
  const list = useRef<FlatList<store.Row>>(null);
  const dirty = useRef(false); // true while the open screen has unsaved changes

  const fail = (e: unknown) => Alert.alert('Something went wrong', String(e));
  const load = async () => {
    const gone = (await hiddenAccounts()).map(a => a.id);
    setAccounts((await store.accounts()).filter(a => !gone.includes(a.id)));
    setRows(await recent());
  };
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
  const back = () => go('home');
  const setDirty = (d: boolean) => { dirty.current = d; };

  const wallets = accounts.filter(a => a.class === 'asset');
  const remove = (id: string) => Alert.alert('Remove this entry?', 'Balances will be updated.', [
    { text: 'Keep' },
    { text: 'Remove', style: 'destructive', onPress: () => { store.voidTxn(id).then(done).catch(fail); } },
  ]);

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        {place === 'transfer' ? <TransferForm key={opened?.id ?? 'new'} wallets={wallets} row={opened} onBack={back} onSaved={done} onDirty={setDirty} />
          : place === 'expense' || place === 'income' ? <EntryForm key={opened?.id ?? place} kind={place} row={opened} accounts={accounts} onNewCategory={load}
            onBack={back} onSaved={done} onRemove={remove} onDirty={setDirty} />
          : place === 'account' ? <AccountForm key={account?.id ?? 'new'} account={account} onBack={back} onSaved={done} onDirty={setDirty} />
          : place === 'search' ? <Search onBack={back} />
          : place === 'menu' ? <Extras wallets={wallets} onChanged={load} onBack={back} />
          : <HomeScreen accounts={accounts} rows={rows} listRef={list} onRemove={remove} onMoney={kind => go(kind)}
            onEdit={r => go(r.type, r)} onAccount={a => { setAccount(a); go('account'); }} />}
      </KeyboardAvoidingView>
      <View style={s.nav}>
        <Tab icon="🏠" label="Home" active={place === 'home'} onPress={() => place === 'home' ? list.current?.scrollToOffset({ offset: 0 }) : back()} />
        <Tab icon="⇄" label="Transfer" active={place === 'transfer'} onPress={() => tab('transfer')} />
        <Tab icon="🔍" label="Search" active={place === 'search'} onPress={() => tab('search')} />
        <Tab icon="☰" label="Menu" active={place === 'menu'} onPress={() => tab('menu')} />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F7F6' },
  nav: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#E1E8E6' },
});
export default function App() { return <SafeAreaProvider><Main /></SafeAreaProvider>; }
