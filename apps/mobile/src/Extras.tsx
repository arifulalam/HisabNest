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
  return (
    <Screen title="Menu" onBack={onBack}>
      <Statement wallets={wallets} />
      <Loans wallets={wallets} onChanged={onChanged} />
      <Reports />
      <Budgets />
      <Backup onChanged={onChanged} />
      <LockToggle />
    </Screen>);
}
