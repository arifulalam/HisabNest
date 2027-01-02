import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
const readable = (v: string) => `${Number(v.slice(8))} ${MONTHS[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}`;

/** A date field that opens a calendar. Future dates cannot be chosen. */
export default function DateStepper({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [shown, setShown] = useState<Date | null>(null); // first day of the month on screen
  const open = () => { const [y, m] = value.split('-').map(Number); setShown(new Date(y, m - 1, 1)); };
  const move = (months: number) => setShown(new Date(shown!.getFullYear(), shown!.getMonth() + months, 1));
  const pick = (date: string) => { onChange(date); setShown(null); };
  const arrow = (text: string, months: number) => (
    <Pressable onPress={() => move(months)} style={{ padding: 10 }}><Text style={{ fontSize: 24, color: '#0F5C55' }}>{text}</Text></Pressable>);

  const cells: (string | null)[] = shown ? [
    ...Array(shown.getDay()).fill(null),
    ...Array.from({ length: new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate() },
      (_, i) => iso(new Date(shown.getFullYear(), shown.getMonth(), i + 1))),
  ] : [];

  return (<>
    <Pressable onPress={open} style={{ backgroundColor: '#F4F7F6', borderRadius: 12, padding: 14 }}>
      <Text style={{ fontSize: 16, color: '#14201E' }}>\ud83d\udcc5 {value === today() ? 'Today, ' : ''}{readable(value)}</Text>
    </Pressable>
    {shown && <Modal transparent animationType="fade" onRequestClose={() => setShown(null)}>
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: '#0007', padding: 20 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 20, padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {arrow('\u00ab', -12)}{arrow('\u2039', -1)}
            <Text style={{ fontWeight: '700', color: '#14201E' }}>{MONTHS[shown.getMonth()]} {shown.getFullYear()}</Text>
            {arrow('\u203a', 1)}{arrow('\u00bb', 12)}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => <Text key={d} style={{ width: '14.28%', textAlign: 'center', color: '#5B6B68', paddingVertical: 6 }}>{d}</Text>)}
            {cells.map((date, i) => {
              const off = !date || date > today();
              return (
                <Pressable key={i} disabled={off} onPress={() => pick(date!)} style={{ width: '14.28%', alignItems: 'center', paddingVertical: 10, borderRadius: 20, backgroundColor: date === value ? '#0F5C55' : 'transparent' }}>
                  <Text style={{ color: date === value ? '#fff' : off ? '#B8C4C2' : '#14201E' }}>{date ? Number(date.slice(8)) : ''}</Text>
                </Pressable>);
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Pressable onPress={() => pick(today())} style={{ padding: 12 }}><Text style={{ color: '#0F5C55', fontWeight: '700' }}>Today</Text></Pressable>
            <Pressable onPress={() => setShown(null)} style={{ padding: 12 }}><Text style={{ color: '#5B6B68' }}>Cancel</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>}
  </>);
}
