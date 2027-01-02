import { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Text, View } from 'react-native';

/** Opening screen: the logo springs in and gently pulses while the app gets ready. */
export default function Splash({ children }: { children?: ReactNode }) {
  const [done, setDone] = useState(false);
  const scale = useRef(new Animated.Value(0.3)).current;
  const turn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = (toValue: number) => Animated.timing(scale, { toValue, duration: 450, useNativeDriver: true });
    Animated.parallel([
      Animated.sequence([Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }), Animated.loop(Animated.sequence([pulse(1.08), pulse(1)]))]),
      Animated.timing(turn, { toValue: 1, duration: 900, useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(() => setDone(true), 2200);
    return () => clearTimeout(timer);
  }, []);

  if (done) return <>{children}</>;
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['-180deg', '0deg'] });
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Animated.Image source={require('../assets/icon.png')} style={{ width: 120, height: 120, borderRadius: 28, transform: [{ scale }, { rotate }] }} />
      <Text style={{ fontSize: 28, fontWeight: '800', color: '#0F5C55' }}>HisabNest</Text>
      <Text style={{ color: '#5B6B68' }}>Follow your money</Text>
      <ActivityIndicator size="large" color="#F2B134" />
    </View>);
}
