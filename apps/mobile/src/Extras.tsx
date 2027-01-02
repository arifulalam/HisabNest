import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import Backup from './Backup';
import Budgets from './Budgets';
import Loans from './Loans';
import { LockToggle } from './Lock';
import Reports from './Reports';
import Screen from './Screen';
import Statement from './Statement';
import * as store from './db/store';

/** The menu screen. New tools are added here. */
export default function Extras({ wallets, onChanged, onBack }: { wallets: store.Account[]; onChanged: () => Promise<void>; onBack: () => void }) {
  const [loans, setLoans] = useState(false);
  if (loans) return <Loans wallets={wallets} onChanged={onChanged} onBack={() => setLoans(false)} />;
  return (
    <Screen title="Menu" onBack={onBack}>
      <Statement wallets={wallets} />
      <Pressable onPress={() => setLoans(true)} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center' }}>
        <Text style={{ fontSize: 17, fontWeight: '700', color: '#0F5C55' }}>{'🤝 Lend and borrow'}</Text>
      </Pressable>
      <Reports />
      <Budgets />
      <Backup onChanged={onChanged} />
      <LockToggle />
    </Screen>);
}
