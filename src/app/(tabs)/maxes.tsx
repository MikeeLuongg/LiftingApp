import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { LIFT_LIBRARY } from '../../engine/presets';
import { useStore } from '../../store/StoreProvider';
import { Body, Button, Card, Chip, ChipRow, EmptyState, Heading, Screen } from '../../ui/components';
import { MUSCLE_LABEL } from '../../ui/labels';
import { space, useColors } from '../../ui/theme';

export default function MaxesScreen() {
  const { data } = useStore();
  const c = useColors();
  const lifts = [...data.lifts].sort((a, b) => a.name.localeCompare(b.name));
  const have = new Set(data.lifts.map((l) => l.name.toLowerCase()));
  const suggestions = LIFT_LIBRARY.filter((t) => !have.has(t.name.toLowerCase()));

  return (
    <Screen>
      {lifts.length === 0 ? (
        <EmptyState
          title="Add your lifts"
          body="Enter a max for each lift you train. Programs use these to set your starting weights."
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
              <Text style={{ fontSize: 18, fontWeight: '700', color: c.text }}>{l.oneRM} lb</Text>
            </Pressable>
          ))}
        </Card>
      )}

      {suggestions.length > 0 ? (
        <Card>
          <Heading>Quick add</Heading>
          <Body muted>Tap a lift to enter your max.</Body>
          <ChipRow>
            {suggestions.map((t) => (
              <Chip
                key={t.name}
                label={`+ ${t.name}`}
                onPress={() => router.push({ pathname: '/lift/[id]', params: { id: 'new', template: t.name } })}
              />
            ))}
          </ChipRow>
        </Card>
      ) : null}

      <Button
        label="Add a custom lift"
        kind="secondary"
        onPress={() => router.push({ pathname: '/lift/[id]', params: { id: 'new' } })}
      />
    </Screen>
  );
}
