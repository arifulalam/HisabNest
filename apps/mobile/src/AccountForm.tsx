import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as store from './db/store';
import { parseAmount } from './domain/ledger';

const TYPES = [['cash', 'Cash'], ['bank', 'Bank'], ['mobile', 'Mobile banking']];
const BANK_KINDS = ['Savings', 'Current', 'Salary', 'DPS', 'Fixed deposit', 'Other'];
const MOBILE_KINDS = ['Personal', 'Merchant', 'Agent', 'Other'];
const PROVIDERS = ['bKash', 'Nagad', 'Rocket', 'Upay', 'Other'];

export default function AccountForm({ account, onClose, onSaved }: { account: store.Account | null; onClose: () => void; onSaved: () => void }) {
  const known = PROVIDERS.slice(0, -1);
  const [type, setType] = useState(account?.subtype ?? 'bank');
  const [name, setName] = useState(account?.name ?? '');
  const [provider, setProvider] = useState(account?.provider ?? '');
  const [other, setOther] = useState(account?.subtype === 'mobile' && !!account.provider && !known.includes(account.provider));
  const [number, setNumber] = useState(account?.number ?? '');
  const [kind, setKind] = useState(account?.kind ?? '');
  const [opening, setOpening] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const cash = type === 'cash';
    const p = cash ? '' : provider.trim(), n = cash ? '' : number.trim();
    const title = name.trim() || (p && [p, n.slice(-4)].filter(Boolean).join(' '));
    const amount = parseAmount(opening);
    const zero = /^[0০.]*$/.test(opening.trim());
    if (cash && !title) return Alert.alert('Please enter a name');
    if (!cash && (!p || !n || !kind)) return Alert.alert('Please fill in the provider, number and account type');
    if (!amount && !zero) return Alert.alert('Please check the opening balance');
    setBusy(true);
    try {
      await store.saveAccount({ id: account?.id, subtype: type, name: title, provider: p, number: n, kind: cash ? '' : kind, opening: amount });
      onSaved();
    } catch (e) { setBusy(false); Alert.alert('Could not save', String(e)); }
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
    <Modal animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <ScrollView style={s.sheet} contentContainerStyle={{ padding: 22, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>{account ? 'Edit account' : 'Add account'}</Text>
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
          {!account?.hasOpening && field(account ? 'Balance before your first entry (optional)' : 'Money in it now (optional)', opening, setOpening, true)}
          <Pressable disabled={busy} onPress={save} style={[s.save, busy && { opacity: 0.4 }]}><Text style={[s.title, { color: '#fff' }]}>Save</Text></Pressable>
          <Pressable onPress={onClose} style={{ padding: 10, alignItems: 'center' }}><Text style={s.label}>Cancel</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0007' },
  sheet: { maxHeight: '90%', flexGrow: 0, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  title: { fontSize: 18, fontWeight: '700', color: '#14201E' },
  label: { color: '#5B6B68', marginBottom: 4 },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14, fontSize: 17, color: '#14201E' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 99, backgroundColor: '#F4F7F6' },
  on: { backgroundColor: '#0F5C55' },
  save: { backgroundColor: '#0F5C55', borderRadius: 16, padding: 16, alignItems: 'center' },
});
