import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import AccountDropdown from './AccountDropdown';
import DateStepper, { today } from './DateStepper';
import Screen from './Screen';
import * as store from './db/store';
import { parseAmount } from './domain/ledger';

type Props = { row: store.Row | null; wallets: store.Account[]; onBack: () => void; onSaved: () => void; onDirty: (dirty: boolean) => void };

export default function TransferForm({ wallets, row, onBack, onSaved, onDirty }: Props) {
  const first = {
    from: row?.moneyId ?? '', to: row?.toId ?? '', amount: row ? String(row.amount / 100) : '',
    fee: row?.fee ? String(row.fee / 100) : '', date: row?.date ?? today(),
  };
  const [form, setForm] = useState(first);
  const [busy, setBusy] = useState(false);
  const { from, to, amount, fee, date } = form;
  const set = (key: keyof typeof first) => (v: string) => setForm(f => ({ ...f, [key]: v }));
  const dirty = (Object.keys(first) as (keyof typeof first)[]).some(k => form[k] !== first[k]);
  useEffect(() => { onDirty(dirty); }, [dirty]);

  const value = parseAmount(amount);
  const charge = parseAmount(fee) ?? 0;
  const feeOk = !!charge || /^[0০.]*$/.test(fee.trim());
  const ready = !!from && !!to && from !== to && !!value && feeOk && !busy;

  const save = async () => {
    if (!ready) return;
    setBusy(true);
    try { await store.addTransfer(from, to, value, charge, date, row?.id); onSaved(); }
    catch (e) { setBusy(false); Alert.alert('Could not save', String(e)); }
  };
  const remove = (id: string) => Alert.alert('Delete this transfer?', 'Both account balances will be updated.', [
    { text: 'Keep' },
    { text: 'Delete', style: 'destructive', onPress: () => { store.voidTxn(id).then(onSaved).catch(e => Alert.alert('Could not delete', String(e))); } },
  ]);

  return (
    <Screen title={row ? 'Edit transfer' : 'Move money'} onBack={onBack}>
      <TextInput keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={set('amount')} style={s.big} />
      <AccountDropdown label="From" accounts={wallets} value={from} onChange={set('from')} />
      <AccountDropdown label="To" accounts={wallets} value={to} onChange={set('to')} />
      {!!from && from === to && <Text style={{ color: '#B3412E' }}>Choose two different accounts</Text>}
      <Text style={s.label}>Charge (optional, e.g. cash-out fee)</Text>
      <TextInput keyboardType="decimal-pad" value={fee} onChangeText={set('fee')} style={s.input} />
      <DateStepper value={date} onChange={set('date')} />
      <Pressable disabled={!ready} onPress={save} style={[s.save, !ready && { opacity: 0.4 }]}><Text style={s.saveText}>Save</Text></Pressable>
      {!!row && <Pressable onPress={() => remove(row.id)} style={{ alignItems: 'center', padding: 10 }}><Text style={{ color: '#B3412E', fontWeight: '700' }}>Delete transfer</Text></Pressable>}
    </Screen>
  );
}

const s = StyleSheet.create({
  big: { fontSize: 40, fontWeight: '800', color: '#14201E' },
  label: { color: '#5B6B68' },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14, fontSize: 17, color: '#14201E' },
  save: { backgroundColor: '#0F5C55', borderRadius: 16, padding: 16, alignItems: 'center' },
  saveText: { fontSize: 18, fontWeight: '700', color: '#fff' },
});
