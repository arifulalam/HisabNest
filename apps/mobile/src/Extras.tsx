import Loans from './Loans';
import Reports from './Reports';
import * as store from './db/store';

/** Extra tools on the home screen. New ones are added here. */
export default function Extras({ wallets, onChanged }: { wallets: store.Account[]; onChanged: () => Promise<void> }) {
  return (<>
    <Loans wallets={wallets} onChanged={onChanged} />
    <Reports />
  </>);
}
