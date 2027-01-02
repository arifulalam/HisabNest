import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import * as SQLite from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';

/** Adds a category, or brings back the existing one with the same name. */
async function saveCategory(kind: string, name: string) {
  const db = await SQLite.openDatabaseAsync('hisabnest.db');
  const found = await db.getFirstAsync<{ id: string }>('SELECT id FROM account WHERE class=? AND lower(name)=lower(?)', kind, name);
  if (found) {
    await db.runAsync('UPDATE account SET archived=0 WHERE id=?', found.id);
    return found.id;
  }
  const id = randomUUID();
  await db.runAsync("INSERT INTO account (id,book_id,name,class,subtype) VALUES (?,'me',?,?,'category')", id, name, kind);
  return id;
}

export default function AddCategory({ kind, onAdded }: { kind: 'expense' | 'income'; onAdded: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const add = async () => {
    if (!name.trim()) return;
    try {
      onAdded(await saveCategory(kind, name.trim()));
      setName('');
      setOpen(false);
    } catch (e) { Alert.alert('Could not add category', String(e)); }
  };

  if (!open) return (
    <Pressable onPress={() => setOpen(true)}>
      <Text style={{ color: '#0F5C55', fontWeight: '700' }}>+ New category</Text>
    </Pressable>);
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <TextInput autoFocus value={name} onChangeText={setName} onSubmitEditing={add} placeholder="Category name"
        style={{ flex: 1, backgroundColor: '#F4F7F6', borderRadius: 12, padding: 12, color: '#14201E' }} />
      <Pressable onPress={add} style={{ backgroundColor: '#0F5C55', borderRadius: 12, paddingHorizontal: 18, justifyContent: 'center' }}>
        <Text style={{ color: '#fff', fontWeight: '700' }}>Add</Text>
      </Pressable>
    </View>);
}
