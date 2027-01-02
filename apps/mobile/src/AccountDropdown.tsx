import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as store from './db/store';
import { formatTaka } from './domain/ledger';

/** Shows the chosen account; tap to open the list. Works for any number of accounts. */
export default function AccountDropdown({ label, accounts, value, onChange }: { label: string; accounts: store.Account[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const chosen = accounts.find(a => a.id === value);
  const title = (a: store.Account) => a.number ? `${a.name} ••${a.number.slice(-4)}` : a.name;
  const line = { flexDirection: 'row', justifyContent: 'space-between', padding: 14 } as const;
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: '#5B6B68' }}>{label}</Text>
      <View style={{ backgroundColor: '#F4F7F6', borderRadius: 12 }}>
        <Pressable onPress={() => setOpen(!open)} style={line}>
          <Text style={{ color: '#14201E', fontWeight: '700', flex: 1 }}>{chosen ? title(chosen) : 'Choose an account'}</Text>
          <Text style={{ color: '#0F5C55' }}>{chosen ? formatTaka(chosen.balance) : ''} {open ? '▴' : '▾'}</Text>
        </Pressable>
        {open && accounts.map(a => (
          <Pressable key={a.id} onPress={() => { onChange(a.id); setOpen(false); }} style={[line, { borderTopWidth: 1, borderColor: '#fff' }]}>
            <Text style={{ color: a.id === value ? '#0F5C55' : '#14201E', flex: 1 }}>{a.id === value ? '✓ ' : ''}{title(a)}</Text>
            <Text style={{ color: '#5B6B68' }}>{formatTaka(a.balance)}</Text>
          </Pressable>))}
      </View>
    </View>);
}
