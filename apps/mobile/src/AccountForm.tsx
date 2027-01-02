import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Screen from './Screen';
import * as store from './db/store';
import { hiddenAccounts, isUsed, openingOf, removeAccount, showAccount } from './db/accounts';
import { formatTaka, parseAmount } from './domain/ledger';

const TYPES = [['cash', 'Cash'], ['bank', 'Bank'], ['mobile', 'Mobile banking']];
const BANK_KINDS = ['Savings', 'Current', 'Salary', 'DPS', 'Fixed deposit', 'Other'];
const MOBILE_KINDS = ['Personal', 'Merchant', 'Agent', 'Other'];
const PROVIDERS = ['bKash', 'Nagad', 'Rocket', 'Upay', 'Other'];

type Props = { account: store.Account | null; onBack: () => void; onSaved: () => void; onDirty: (dirty: boolean) => void };

export default function AccountForm({ account, onBack, onSaved, onDirty }: Props) {
  const known = PROVIDERS.slice(0, -1);
  const [type, setType] = useState(account?.subtype ?? 'bank');
  const [name, setName] = useState(account?.name ?? '');
  const [provider, setProvider] = useState(account?.provider ?? '');
  const [other, setOther] = useState(account?.subtype === 'mobile' && !!account.provider && !known.includes(account.provider));
  const [number, setNumber] = useState(account?.number ?? '');
  const [kind, setKind] = useState(account?.kind ?? '');
  const [opening, setOpening] = useState('');
  const [start, setStart] = useState<{ ids: string[]; text: string }>({ ids: [], text: '' });
  const [hidden, setHidden] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(!!account);

  const fail = (e: unknown) => { setBusy(false); Alert.alert('Something went wrong', String(e)); };
  useEffect(() => {
    const load = async () => {
      if (!account) return setHidden((await hiddenAccounts()).filter(a => a.archived === 1));
      const found = await openingOf(account.id);
      const text = found.amount > 0 ? String(found.amount / 100) : '';
      setStart({ ids: found.ids, text }); setOpening(text); setBusy(false);
    };
    load().catch(fail);
  }, []);

  // Unsaved changes: compare with how the screen looked when it opened.
  const now = JSON.stringify([type, name, provider, number, kind]);
  const [first] = useState(now);
  useEffect(() => { onDirty(now !== first || opening !== start.text); }, [now, opening, start]);

  const save = async () => {
    const cash = type === 'cash';
    const p = cash ? '' : provider.trim(), n = cash ? '' : number.trim();
    const title = name.trim() || (p && [p, n.slice(-4)].filter(Boolean).join(' '));
    const amount = parseAmount(opening);
    const zero = /^[0০.]*$/.test(opening.trim());
    if (cash && !title) return Alert.alert('Please enter a name');
    if (!cash && (!p || !n || !kind)) return Alert.alert('Please fill in the provider, number and account type');
    if (!amount && !zero) return Alert.alert('Please check the starting balance');
    setBusy(true);
    try {
      const changed = opening !== start.text;
      await store.saveAccount({ id: account?.id, subtype: type, name: title, provider: p, number: n, kind: cash ? '' : kind, opening: changed ? amount : null });
      // The new starting balance is saved first, then the old one is removed.
      if (changed) for (const id of start.ids) await store.voidTxn(id);
      onSaved();
    } catch (e) { fail(e); }
  };

  const remove = async (a: store.Account) => {
    try {
      const used = await isUsed(a.id);
      if (used && a.balance !== 0) return Alert.alert('Move the money first', `This account still has ${formatTaka(a.balance)}. Use Transfer to empty it, then hide it.`);
      Alert.alert(used ? 'Hide this account?' : 'Delete this account?',
        used ? 'Its records stay. You can show it again from Add account.' : 'Its starting balance is removed too.', [
        { text: 'Keep' },
        { text: used ? 'Hide' : 'Delete', style: 'destructive', onPress: () => { removeAccount(a.id, used).then(onSaved).catch(fail); } },
      ]);
    } catch (e) { fail(e); }
  };

  const chips = (list: string[][], chosen: string, pick: (v: string) => void) => (
    <View style={s.wrap}>{list.map(([value, label]) => (
      <Pressable key={value} onPress={() => pick(value)} style={[s.chip, chosen === value && s.on]}>
        <Text style={{ color: chosen === value ? '#fff' : '#14201E' }}>{label}</Text>
      </Pressable>))}
    </View>);
  const same = (list: string[]) => list.map(v => [v, v]);
  const field = (label: string, value: string, change: (v: string) => void, numeric = false) => (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput value={value} onChangeText={change} keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} style={s.input} />
    </View>);

  return (
    <Screen title={account ? 'Edit account' : 'Add account'} onBack={onBack}>
      {!account && chips(TYPES, type, v => { setType(v); setProvider(''); setKind(''); setOther(false); })}
      {type === 'bank' && field('Bank name', provider, setProvider)}
      {type === 'mobile' && <>
        <Text style={s.label}>Provider</Text>
        {chips(same(PROVIDERS), other ? 'Other' : provider, v => { setOther(v === 'Other'); setProvider(v === 'Other' ? '' : v); })}
        {other && field('Provider name', provider, setProvider)}
      </>}
      {type !== 'cash' && <>
        {field(type === 'bank' ? 'Account number' : 'Mobile number', number, setNumber, true)}
        <Text style={s.label}>Account type</Text>
        {chips(same(type === 'bank' ? BANK_KINDS : MOBILE_KINDS), kind, setKind)}
      </>}
      {field(type === 'cash' ? 'Name (e.g. Shop drawer)' : 'Nickname (optional)', name, setName)}
      {field('Starting balance (optional, clear to remove)', opening, setOpening, true)}
      <Pressable disabled={busy} onPress={save} style={[s.save, busy && { opacity: 0.4 }]}><Text style={s.saveText}>Save</Text></Pressable>
      {!!account && <Pressable disabled={busy} onPress={() => remove(account)} style={{ alignItems: 'center', padding: 10 }}><Text style={{ color: '#B3412E', fontWeight: '700' }}>Delete or hide account</Text></Pressable>}
      {hidden.length > 0 && <>
        <Text style={s.label}>Hidden accounts. Tap to show again.</Text>
        <View style={s.wrap}>{hidden.map(a => (
          <Pressable key={a.id} onPress={() => { showAccount(a.id).then(onSaved).catch(fail); }} style={s.chip}><Text>{a.name}</Text></Pressable>))}
        </View>
      </>}
    </Screen>
  );
}

const s = StyleSheet.create({
  label: { color: '#5B6B68', marginBottom: 4 },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14, fontSize: 17, color: '#14201E' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#F4F7F6' },
  on: { backgroundColor: '#0F5C55' },
  save: { backgroundColor: '#0F5C55', borderRadius: 16, padding: 16, alignItems: 'center' },
  saveText: { fontSize: 18, fontWeight: '700', color: '#fff' },
});
