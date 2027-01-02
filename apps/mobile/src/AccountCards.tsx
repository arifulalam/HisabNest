import { ComponentRef, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as store from './db/store';
import { formatTaka } from './domain/ledger';

const LOOK: Record<string, { label: string; colour: string }> = {
  cash: { label: '💵 Cash', colour: '#0F5C55' },
  bank: { label: '🏦 Bank', colour: '#1F3A5F' },
  mobile: { label: '📱 Mobile banking', colour: '#8E2457' },
};

/** One card per account, swiped sideways. After the last card comes the first again. */
export default function AccountCards({ accounts, onOpen }: { accounts: store.Account[]; onOpen: (a: store.Account) => void }) {
  const width = useWindowDimensions().width - 40;
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const count = accounts.length;
  const loop = count > 1;
  // A copy of the last card sits before the first, and of the first after the last.
  const pages = loop ? [accounts[count - 1], ...accounts, accounts[0]] : accounts;

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!loop) return;
    const page = Math.round(e.nativeEvent.contentOffset.x / width);
    const real = (page - 1 + count) % count;
    setIndex(real);
    if (page === 0 || page === count + 1) scroller.current?.scrollTo({ x: (real + 1) * width, animated: false });
  };

  return (
    <View style={{ gap: 8 }}>
      <ScrollView key={`${count}-${width}`} ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={settle}
        onLayout={() => { setIndex(0); if (loop) scroller.current?.scrollTo({ x: width, animated: false }); }}>
        {pages.map((a, i) => {
          const look = LOOK[a.subtype] ?? LOOK.cash;
          return (
            <View key={i} style={{ width }}>
              <Pressable onPress={() => onOpen(a)} style={[s.card, { backgroundColor: look.colour }]}>
                <View style={s.line}><Text style={s.soft}>{look.label}</Text><Text style={s.soft}>{a.kind || (a.subtype === 'cash' ? 'Cash' : '')}</Text></View>
                <View>
                  <Text style={s.title}>{a.provider || a.name}</Text>
                  {!!a.provider && <Text style={s.soft}>{a.name}</Text>}
                </View>
                <Text style={s.number}>{a.number || ' '}</Text>
                <View>
                  <Text style={s.soft}>Balance</Text>
                  <Text style={s.balance}>{formatTaka(a.balance)}</Text>
                </View>
              </Pressable>
            </View>);
        })}
      </ScrollView>
      {loop && <Text style={{ textAlign: 'center', color: '#5B6B68' }}>‹ {index + 1} of {count} ›</Text>}
    </View>);
}

const s = StyleSheet.create({
  card: { borderRadius: 20, padding: 20, minHeight: 190, justifyContent: 'space-between', gap: 8 },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  soft: { color: '#E3EEF0' },
  title: { color: '#fff', fontSize: 20, fontWeight: '800' },
  number: { color: '#fff', fontSize: 18, letterSpacing: 2 },
  balance: { color: '#fff', fontSize: 26, fontWeight: '800' },
});
