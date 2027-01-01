import { Pressable, Text, View } from 'react-native';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => iso(new Date());
const shift = (value: string, days: number) => {
  const [y, m, d] = value.split('-').map(Number);
  return iso(new Date(y, m - 1, d + days));
};

/** Arrows move one day; hold an arrow to jump a month (30 days). Future dates are not allowed. */
export default function DateStepper({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const label = value === today() ? 'Today' : value === shift(today(), -1) ? 'Yesterday' : value;
  const arrow = (text: string, days: number) => {
    const move = (n: number) => { const next = shift(value, n); onChange(next > today() ? today() : next); };
    return (
      <Pressable onPress={() => move(days)} onLongPress={() => move(days * 30)} style={{ paddingHorizontal: 24, paddingVertical: 10 }}>
        <Text style={{ fontSize: 24, color: '#0F5C55' }}>{text}</Text>
      </Pressable>);
  };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F4F7F6', borderRadius: 12 }}>
      {arrow('‹', -1)}
      <Text style={{ fontSize: 16, color: '#14201E' }}>{label}</Text>
      {arrow('›', 1)}
    </View>);
}
