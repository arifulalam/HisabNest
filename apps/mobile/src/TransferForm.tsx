import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import AccountDropdown from './AccountDropdown';
import DateStepper, { today } from './DateStepper';
import * as store from './db/store';
import { parseAmount } from './domain/ledger';

export default function TransferForm({ wallets, row, onClose, onSaved }: { row: store.Row | null; wallets: store.Account[]; onClose: () => void; onSaved: () => void }) {
  const [from, setFrom] = useState(row?.moneyId ?? '');
  const [to, setTo] = useState(row?.toId ?? '');
  const [amount, setAmount] = useState(row ? String(row.amount / 100) : '');
  const [fee, setFee] = useState(row?.fee ? String(row.fee / 100) : '');
  const [date, setDate] = useState(row?.date ?? today());
  const [busy, setBusy] = useState(false);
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

  return (
    <Modal animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.shade}>
        <ScrollView style={s.sheet} contentContainerStyle={{ padding: 22, gap: 12 }} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>{row ? 'Edit transfer' : 'Move money'}</Text>
          <TextInput autoFocus={!row} keyboardType="decimal-pad" placeholder="৳ 0" value={amount} onChangeText={setAmount} style={s.big} />
          <AccountDropdown label="From" accounts={wallets} value={from} onChange={setFrom} />
          <AccountDropdown label="To" accounts={wallets} value={to} onChange={setTo} />
          {!!from && from === to && <Text style={{ color: '#B3412E' }}>Choose two different accounts</Text>}
          <Text style={s.label}>Charge (optional, e.g. cash-out fee)</Text>
          <TextInput keyboardType="decimal-pad" value={fee} onChangeText={setFee} style={s.input} />
          <DateStepper value={date} onChange={setDate} />
          <Pressable disabled={!ready} onPress={save} style={[s.save, !ready && { opacity: 0.4 }]}><Text style={[s.title, { color: '#fff' }]}>Save</Text></Pressable>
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
  big: { fontSize: 40, fontWeight: '800', color: '#14201E' },
  label: { color: '#5B6B68' },
  input: { backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14, fontSize: 17, color: '#14201E' },
  save: { backgroundColor: '#0F5C55', borderRadius: 16, padding: 16, alignItems: 'center' },
});
