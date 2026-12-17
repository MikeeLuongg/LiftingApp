import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '../../store/StoreProvider';
import { Button, Card, EmptyState, Screen } from '../../ui/components';
import { ExercisePicker } from '../../ui/ExercisePicker';
import { maxLabel, MUSCLE_LABEL } from '../../ui/labels';
import { space, useColors } from '../../ui/theme';

export default function MaxesScreen() {
  const { data } = useStore();
  const c = useColors();
  const lifts = [...data.lifts].sort((a, b) => a.name.localeCompare(b.name));
  const [browsing, setBrowsing] = useState(false);

  return (
    <Screen>
      {lifts.length === 0 ? (
        <EmptyState
          title="Add your lifts"
          body="Pick exercises from the library and enter a max for each one you know. Programs use these to set your starting weights; without one, your first workout sets it."
        />
      ) : (
        <Card style={{ padding: 0, gap: 0 }}>
          {lifts.map((l, i) => (
            <Pressable
              key={l.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/lift/[id]', params: { id: l.id } })}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md,
                borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.border, opacity: pressed ? 0.6 : 1,
              })}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{l.name}</Text>
                <Text style={{ fontSize: 13, color: c.textMuted }}>
                  {l.primary.map((m) => MUSCLE_LABEL[m]).join(', ')}
                </Text>
              </View>
              <Text style={{ fontSize: 18, fontWeight: '700', color: l.oneRM > 0 || l.loading === 'bodyweight' ? c.text : c.textMuted }}>
                {maxLabel(l)}
              </Text>
            </Pressable>
          ))}
        </Card>
      )}

      <Button label="Browse the exercise library" onPress={() => setBrowsing(true)} />
      <ExercisePicker
        visible={browsing}
        lifts={data.lifts}
        onClose={() => setBrowsing(false)}
        onPick={(lift, isNew) => {
          setBrowsing(false);
          router.push({ pathname: '/lift/[id]', params: isNew ? { id: 'new', libraryId: lift.libraryId } : { id: lift.id } });
        }}
      />
      <Button
        label="Add a custom lift"
        kind="secondary"
        onPress={() => router.push({ pathname: '/lift/[id]', params: { id: 'new' } })}
      />
    </Screen>
  );
}
