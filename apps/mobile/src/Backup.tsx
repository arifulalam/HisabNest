import { Alert, Pressable, Text, View } from 'react-native';
import { Directory, File } from 'expo-file-system';
import { today } from './DateStepper';
import { exportData, importData } from './db/backup';
import { parseBackup } from './domain/backup';

export default function Backup({ onChanged }: { onChanged: () => Promise<void> }) {
  const save = async () => {
    let folder: Directory;
    try { folder = await Directory.pickDirectoryAsync(); }
    catch { return; } // the person closed the folder picker
    try {
      const file = folder.createFile(`hisabnest-${today()}-${Date.now()}.json`, 'application/json');
      await file.write(await exportData());
      Alert.alert('Backup saved', 'Keep a copy somewhere other than this phone. The file is not password protected.');
    } catch (e) { Alert.alert('Backup failed', String(e)); }
  };

  const restore = async () => {
    try {
      const picked = await File.pickFileAsync();
      if (picked.canceled) return;
      const backup = parseBackup(await picked.result.text());
      Alert.alert('Replace everything?', `All records on this phone will be replaced by the backup from ${backup.createdAt.slice(0, 10)}.`, [
        { text: 'Cancel' },
        { text: 'Replace', style: 'destructive', onPress: () => {
          importData(backup).then(onChanged).then(() => Alert.alert('Restored'))
            .catch(e => Alert.alert('Restore failed, nothing was changed', String(e)));
        } },
      ]);
    } catch (e) { Alert.alert('Could not read the file', String(e)); }
  };

  const button = (label: string, press: () => void) => (
    <Pressable onPress={press} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 16, padding: 14, alignItems: 'center' }}>
      <Text style={{ fontWeight: '700', color: '#0F5C55' }}>{label}</Text>
    </Pressable>);

  return <View style={{ flexDirection: 'row', gap: 10 }}>{button('💾 Back up', save)}{button('♻️ Restore', restore)}</View>;
}
