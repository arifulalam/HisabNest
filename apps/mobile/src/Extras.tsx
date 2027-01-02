import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import Backup from './Backup';
import Budgets from './Budgets';
import Loans from './Loans';
import { LockToggle } from './Lock';
import Reports from './Reports';
import Search from './Search';
import * as store from './db/store';

/** Extra tools on the home screen, folded away so recent entries stay visible. New ones are added here. */
export default function Extras({ wallets, onChanged }: { wallets: store.Account[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (<>
    <Pressable onPress={() => setOpen(!open)} style={{ alignItems: 'center', paddingVertical: 4 }}>
      <Text style={{ color: '#0F5C55', fontWeight: '700' }}>{open ? 'Fewer tools \u25b4' : 'More tools \u25be'}</Text>
    </Pressable>
    {open && <>
      <Search />
      <Loans wallets={wallets} onChanged={onChanged} />
      <Reports />
      <Budgets />
      <Backup onChanged={onChanged} />
      <LockToggle />
    </>}
  </>);
}
