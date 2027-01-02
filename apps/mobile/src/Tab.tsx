import { Pressable, Text } from 'react-native';
import { leave } from './guard';

/** One bottom-bar item: icon on top, label underneath. */
export default function Tab({ icon, label, active, onPress }: { icon: string; label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={() => leave(onPress)} accessibilityRole="button" accessibilityLabel={label} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 }}>
      <Text style={{ fontSize: 22, color: '#0F5C55' }}>{icon}</Text>
      <Text style={{ fontSize: 12, fontWeight: active ? '800' : '500', color: active ? '#0F5C55' : '#5B6B68' }}>{label}</Text>
    </Pressable>);
}
