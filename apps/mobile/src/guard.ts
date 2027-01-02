import { Alert } from 'react-native';

/** Set dirty while a screen holds unsaved input that leaving would lose. */
export const guard = { dirty: false };

/** Runs the action, asking first if something would be lost. */
export function leave(action: () => void) {
  if (!guard.dirty) return action();
  Alert.alert('Discard changes?', 'What you entered has not been saved.', [
    { text: 'Keep editing', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: () => { guard.dirty = false; action(); } },
  ]);
}
