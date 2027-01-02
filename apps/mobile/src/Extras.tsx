import { useRef, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Backup from './Backup';
import Budgets from './Budgets';
import Loans from './Loans';
import { LockToggle } from './Lock';
import Reports from './Reports';
import Search from './Search';
import Statement from './Statement';
import * as store from './db/store';

/** The menu that slides in from the right. New tools are added here. */
export default function Extras({ wallets, onChanged }: { wallets: store.Account[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const slide = useRef(new Animated.Value(320)).current;
  const show = () => { slide.setValue(320); setOpen(true); Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start(); };
  const close = () => Animated.timing(slide, { toValue: 320, duration: 180, useNativeDriver: true }).start(() => setOpen(false));

  return (<>
    <Pressable onPress={show} style={{ alignSelf: 'flex-end', paddingVertical: 4 }}>
      <Text style={{ color: '#0F5C55', fontWeight: '700', fontSize: 17 }}>\u2630 Menu</Text>
    </Pressable>
    {open && <Modal transparent onRequestClose={close}>
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: '#0007' }}>
        <Pressable onPress={close} style={{ flex: 1 }} />
        <Animated.View style={{ width: '80%', maxWidth: 320, backgroundColor: '#F4F7F6', transform: [{ translateX: slide }] }}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 48, gap: 10 }}>
            <Statement wallets={wallets} />
            <Search />
            <Loans wallets={wallets} onChanged={onChanged} />
            <Reports />
            <Budgets />
            <Backup onChanged={onChanged} />
            <LockToggle />
            <Pressable onPress={close} style={{ padding: 14, alignItems: 'center' }}><Text style={{ color: '#5B6B68' }}>Close menu</Text></Pressable>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>}
  </>);
}
