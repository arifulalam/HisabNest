import { Pressable, StyleSheet, Text } from 'react-native';

/** The home-screen button that opens search. */
export default function SearchButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.button}>
      <Text style={s.link}>🔍 Search</Text>
    </Pressable>);
}

const s = StyleSheet.create({
  button: { backgroundColor: '#fff', borderRadius: 16, padding: 16, alignItems: 'center' },
  link: { fontSize: 17, fontWeight: '700', color: '#0F5C55' },
});
