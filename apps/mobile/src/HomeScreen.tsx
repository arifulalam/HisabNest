import { RefObject } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import AccountCards from './AccountCards';
import * as store from './db/store';
import { formatTaka } from './domain/ledger';

const C = { teal: '#0F5C55', gold: '#F2B134', ink: '#14201E', soft: '#5B6B68', red: '#B3412E' };

type Props = {
  accounts: store.Account[]; rows: store.Row[]; listRef: RefObject<FlatList<store.Row> | null>;
  onAccount: (a: store.Account | null) => void; onEdit: (r: store.Row) => void; onRemove: (id: string) => void;
  onMoney: (kind: 'expense' | 'income') => void;
};

export default function HomeScreen({ accounts, rows, listRef, onAccount, onEdit, onRemove, onMoney }: Props) {
  const wallets = accounts.filter(a => a.class === 'asset');
  const total = wallets.reduce((sum, a) => sum + a.balance, 0);
  // A person's balance is positive when they owe you, negative when you owe them.
  const people = accounts.filter(a => a.subtype === 'loan');
  const lent = people.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  const borrowed = people.reduce((sum, a) => sum + Math.max(0, -a.balance), 0);

  const column = (label: string, value: number, colour: string) => (
    <View style={s.column}>
      <Text style={{ color: C.soft }}>{label}</Text>
      <Text style={{ fontSize: 18, fontWeight: '800', color: colour }}>{formatTaka(value)}</Text>
    </View>);

  return (<>
    <FlatList
      ref={listRef}
      data={rows}
      keyExtractor={r => r.id}
      contentContainerStyle={{ padding: 20, gap: 10 }}
      ListHeaderComponent={<View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={require('../assets/icon.png')} style={{ width: 40, height: 40, borderRadius: 10 }} />
          <Text style={s.brand}>HisabNest</Text>
        </View>
        <View style={s.total}>
          <Text style={{ color: '#D5ECE8' }}>Total balance</Text>
          <Text style={s.totalText}>{formatTaka(total)}</Text>
        </View>
        {wallets.length > 0 && <AccountCards accounts={wallets} onOpen={onAccount} />}
        <Pressable onPress={() => onAccount(null)} style={{ alignItems: 'center' }}><Text style={{ color: C.teal, fontWeight: '700' }}>+ Add account</Text></Pressable>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {column('Lent, to receive', lent, C.teal)}
          {column('Borrowed, to pay', borrowed, C.red)}
        </View>
        <Text style={s.h}>Recent</Text>
      </View>}
      ListEmptyComponent={<Text style={{ color: C.soft }}>Nothing yet. Tap “Money out” to add your first expense.</Text>}
      renderItem={({ item, index }) => (
        <View style={{ gap: 8 }}>
          {item.date !== rows[index - 1]?.date && <Text style={{ color: C.soft, fontWeight: '700' }}>{item.date}</Text>}
          <Pressable onPress={() => onEdit(item)} onLongPress={() => onRemove(item.id)} style={s.row}>
            <View style={{ flex: 1 }}><Text style={s.h}>{item.category}</Text><Text style={{ color: C.soft }}>{item.account}</Text></View>
            <Text style={[s.h, { color: item.type === 'income' ? C.teal : item.type === 'transfer' ? C.ink : C.red }]}>{item.type === 'income' ? '+' : item.type === 'transfer' ? '' : '−'}{formatTaka(item.amount)}</Text>
          </Pressable>
        </View>)}
    />
    <View style={s.bar}>
      <Pressable style={[s.btn, { backgroundColor: C.gold }]} onPress={() => onMoney('expense')}><Text style={s.h}>− Money out</Text></Pressable>
      <Pressable style={[s.btn, { backgroundColor: C.teal }]} onPress={() => onMoney('income')}><Text style={[s.h, { color: '#fff' }]}>+ Money in</Text></Pressable>
    </View>
  </>);
}

const s = StyleSheet.create({
  brand: { fontSize: 24, fontWeight: '800', color: C.teal },
  total: { backgroundColor: C.teal, borderRadius: 20, padding: 18 },
  totalText: { color: '#fff', fontSize: 34, fontWeight: '800' },
  column: { flex: 1, backgroundColor: '#fff', borderRadius: 16, padding: 14, gap: 4 },
  h: { fontSize: 17, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  bar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  btn: { flex: 1, borderRadius: 16, padding: 14, alignItems: 'center' },
});
