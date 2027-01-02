import { createElement, ReactNode, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Modal, Pressable, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SQLite from 'expo-sqlite';

const AWAY_MS = 30_000; // short trips, such as picking a backup folder, do not lock

async function settings() {
  const db = await SQLite.openDatabaseAsync('hisabnest.db');
  await db.execAsync('CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
  return db;
}
const isEnabled = async () =>
  (await (await settings()).getFirstAsync<{ value: string }>("SELECT value FROM setting WHERE key='lock'"))?.value === '1';

/** True when the phone has no screen lock, so nobody is ever shut out of their own records. */
const noPhoneLock = async () => (await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE;
const confirm = async () => (await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock HisabNest' })).success;

export function LockGate({ children }: { children?: ReactNode }) {
  const [locked, setLocked] = useState(true);
  const [started, setStarted] = useState(false);
  const leftAt = useRef(0);

  const unlock = async () => {
    try {
      if ((await noPhoneLock()) || (await confirm())) { setLocked(false); setStarted(true); }
    } catch (e) { Alert.alert('Could not unlock', String(e)); }
  };
  useEffect(() => {
    isEnabled().then(on => { if (on) return unlock(); setLocked(false); setStarted(true); })
      .catch(e => Alert.alert('Could not start', String(e)));
    const sub = AppState.addEventListener('change', state => {
      if (state === 'background') leftAt.current = Date.now();
      if (state !== 'active' || !leftAt.current) return;
      const away = Date.now() - leftAt.current;
      leftAt.current = 0;
      if (away > AWAY_MS) isEnabled().then(on => { if (on) { setLocked(true); unlock(); } }).catch(() => setLocked(true));
    });
    return () => sub.remove();
  }, []);

  const screen = (
    <View style={{ flex: 1, backgroundColor: '#0F5C55', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
      <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800' }}>HisabNest</Text>
      <Pressable onPress={unlock} style={{ backgroundColor: '#F2B134', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 36 }}>
        <Text style={{ fontWeight: '700', fontSize: 17 }}>Unlock</Text>
      </Pressable>
    </View>);

  // After the first unlock the app stays mounted, so half-typed entries survive a lock.
  if (!started) return screen;
  return (<>
    {children}
    {locked && <Modal onRequestClose={() => {}}>{screen}</Modal>}
  </>);
}

export function LockToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => { isEnabled().then(setOn).catch(() => {}); }, []);

  const toggle = async () => {
    try {
      if (!on && (await noPhoneLock())) return Alert.alert('Set a screen lock first', 'Add a PIN, pattern or fingerprint in your phone settings.');
      if (!(await noPhoneLock()) && !(await confirm())) return;
      await (await settings()).runAsync("INSERT OR REPLACE INTO setting (key,value) VALUES ('lock',?)", on ? '0' : '1');
      setOn(!on);
    } catch (e) { Alert.alert('Could not change the lock', String(e)); }
  };

  return createElement(Pressable, { onPress: toggle, style: { backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center' } },
    createElement(Text, { style: { fontSize: 17, fontWeight: '700', color: '#0F5C55' } }, on ? '🔒 App lock: on' : '🔓 App lock: off'));
}
