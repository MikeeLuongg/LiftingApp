// Backup and restore. Your data only lives on this phone, so a backup protects it if you
// delete the app or switch phones. The backup is plain text you can save in Notes or Files.
import { router } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';
import { parseStoredData } from '../store/reducer';
import { useStore } from '../store/StoreProvider';
import { Body, Button, Card, confirm, Field, Heading, Notice, notify, Screen } from '../ui/components';

export default function BackupScreen() {
  const { data, dispatch } = useStore();
  const [text, setText] = useState('');

  async function share() {
    try {
      await Share.share({ title: 'LiftLog backup', message: JSON.stringify(data) });
    } catch {
      notify('Could not share', 'Try again, or copy the backup another way.');
    }
  }

  function restore() {
    const parsed = parseStoredData(text.trim());
    if (!parsed) return notify('Not a LiftLog backup', 'Paste the whole backup text, starting with { and ending with }.');
    confirm(
      'Replace all data?',
      `This replaces everything on this phone with the backup: ${parsed.lifts.length} lifts, ${parsed.programs.length} programs and ${parsed.sessions.length} workouts. This can't be undone.`,
      'Replace',
      () => {
        dispatch({ type: 'hydrate', data: parsed });
        setText('');
        router.back();
      },
    );
  }

  return (
    <Screen>
      <Notice kind="info">
        Your data is stored only on this phone. If you delete Expo Go or this app, or switch phones, it&apos;s gone unless you have a backup.
      </Notice>
      <Card>
        <Heading>Back up</Heading>
        <Body muted>
          {data.lifts.length} lifts · {data.programs.length} programs · {data.sessions.length} workouts. Share the backup to Notes, Files or an email to yourself.
        </Body>
        <Button label="Share backup" onPress={share} />
      </Card>
      <Card>
        <Heading>Restore</Heading>
        <Field
          label="Paste a backup"
          value={text}
          onChangeText={setText}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="{&quot;version&quot;:1,..."
          hint="Restoring replaces all data on this phone."
        />
        <Button label="Restore from backup" kind="danger" disabled={!text.trim()} onPress={restore} />
      </Card>
    </Screen>
  );
}
