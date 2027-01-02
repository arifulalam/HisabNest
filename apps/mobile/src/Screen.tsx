import { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

/** A screen that fills the space above the bottom bar, with Back at the top right. */
export default function Screen({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 }}>
        <Text style={{ fontSize: 20, fontWeight: '800', color: '#14201E' }}>{title}</Text>
        <Pressable onPress={onBack} accessibilityRole="button" style={{ padding: 8 }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: '#0F5C55' }}>Back ›</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    </View>);
}
