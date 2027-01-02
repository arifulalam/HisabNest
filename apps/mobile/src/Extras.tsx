import { useEffect, useState } from 'react';
import { BackHandler, Pressable, Text } from 'react-native';
import Backup from './Backup';
import Budgets from './Budgets';
import Categories from './Categories';
import Loans from './Loans';
import { LockToggle } from './Lock';
import Prices from './Prices';
import Reports from './Reports';
import Screen from './Screen';
import Statement from './Statement';
import * as store from './db/store';
import { leave } from './guard';

type Page = 'menu' | 'statement' | 'loans' | 'reports' | 'budgets' | 'categories' | 'prices';

/** The menu screen and the screens opened from it. New tools are added here. */
export default function Extras({ wallets, onChanged, onBack }: { wallets: store.Account[]; onChanged: () => Promise<void>; onBack: () => void }) {
  const [page, setPage] = useState<Page>('menu');
  const back = () => setPage('menu');
  // The phone's back button returns from a tool to the menu.
  useEffect(() => {
    if (page === 'menu') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { leave(back); return true; });
    return () => sub.remove();
  }, [page]);

  if (page === 'statement') return <Statement wallets={wallets} onBack={back} />;
  if (page === 'loans') return <Loans wallets={wallets} onChanged={onChanged} onBack={back} />;
  if (page === 'reports') return <Reports onBack={back} />;
  if (page === 'budgets') return <Budgets onBack={back} />;
  if (page === 'categories') return <Categories onBack={back} onChanged={onChanged} />;
  if (page === 'prices') return <Prices onBack={back} />;

  const link = (to: Page, label: string) => (
    <Pressable onPress={() => setPage(to)} style={{ backgroundColor: '#F4F7F6', borderRadius: 16, padding: 16, alignItems: 'center' }}>
      <Text style={{ fontSize: 17, fontWeight: '700', color: '#0F5C55' }}>{label}</Text>
    </Pressable>);
  return (
    <Screen title="Menu" onBack={onBack}>
      {link('statement', '📒 Account statement')}
      {link('loans', '🤝 Lend and borrow')}
      {link('reports', '📊 Monthly report')}
      {link('budgets', '🎯 Budgets')}
      {link('prices', '🧅 Item prices')}
      {link('categories', '🗂️ Categories')}
      <Backup onChanged={onChanged} />
      <LockToggle />
    </Screen>);
}
