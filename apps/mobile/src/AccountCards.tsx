import { ComponentRef, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as store from './db/store';
import { formatTaka } from './domain/ledger';

const LOOK: Record<string, { label: string; colour: string }> = {
  cash: { label: '💵 Cash', colour: '#0F5C55' },
  bank: { label: '🏦 Bank', colour: '#1F3A5F' },
  mobile: { label: '📱 Mobile banking', colour: '#8E2457' },
};

/** One card per account, swiped sideways, with the neighbours peeking in. It loops. */
export default function AccountCards({ accounts, onOpen }: { accounts: store.Account[]; onOpen: (a: store.Account) => void }) {
  const width = useWindowDimensions().width - 40;
  const item = width - 40; // leaves a slice of the card on each side
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const count = accounts.length;
  const loop = count > 1;
  const at = (i: number) => accounts[((i % count) + count) % count];
  // Two copies on each end, so a neighbour is always there while looping.
  const pages = loop ? Array.from({ length: count + 4 }, (_, i) => at(i - 2)) : accounts;

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!loop) return;
    const page = Math.round(e.nativeEvent.contentOffset.x / item);
    const real = (((page - 2) % count) + count) % count;
    setIndex(real);
    if (page < 2 || page > count + 1) scroller.current?.scrollTo({ x: (real + 2) * item, animated: false });
  };

  return (
    <View style={{ gap: 8 }}>
      <ScrollView key={`${count}-${width}`} ref={scroller} horizontal showsHorizontalScrollIndicator={false}
        snapToInterval={item} decelerationRate="fast" disableIntervalMomentum
        contentContainerStyle={{ paddingHorizontal: 20 }} onMomentumScrollEnd={settle}
        onContentSizeChange={() => { setIndex(0); if (loop) scroller.current?.scrollTo({ x: 2 * item, animated: false }); }}>
        {pages.map((a, i) => {
          const look = LOOK[a.subtype] ?? LOOK.cash;
          return (
            <View key={i} style={{ width: item, paddingHorizontal: 6 }}>
              <Pressable onPress={() => onOpen(a)} style={[s.card, { backgroundColor: look.colour }]}>
                <View style={s.line}><Text style={s.soft}>{look.label}</Text><Text style={s.soft}>{a.kind || (a.subtype === 'cash' ? 'Cash' : '')}</Text></View>
                <View>
                  <Text numberOfLines={1} style={s.title}>{a.provider || a.name}</Text>
                  <Text numberOfLines={1} style={s.soft}>{a.provider ? a.name : ' '}</Text>
                </View>
                <Text numberOfLines={1} adjustsFontSizeToFit style={s.number}>{a.number || ' '}</Text>
                <View>
                  <Text style={s.soft}>Balance</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={s.balance}>{formatTaka(a.balance)}</Text>
                </View>
              </Pressable>
            </View>);
        })}
      </ScrollView>
      {loop && <Text style={{ textAlign: 'center', color: '#5B6B68' }}>‹ {index + 1} of {count} ›</Text>}
    </View>);
}

const s = StyleSheet.create({
  card: { height: 220, borderRadius: 20, padding: 18, justifyContent: 'space-between' },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  soft: { color: '#E3EEF0' },
  title: { color: '#fff', fontSize: 20, fontWeight: '800' },
  number: { color: '#fff', fontSize: 17, letterSpacing: 2 },
  balance: { color: '#fff', fontSize: 26, fontWeight: '800' },
});
