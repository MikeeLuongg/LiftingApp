import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { GOALS } from '../../engine/goals';
import { useStore } from '../../store/StoreProvider';
import { Button, EmptyState, Screen } from '../../ui/components';
import { weekLabel } from '../../ui/labels';
import { radius, space, useColors } from '../../ui/theme';

export default function ProgramsScreen() {
  const { data } = useStore();
  const c = useColors();

  return (
    <Screen>
      {data.programs.length === 0 ? (
        <EmptyState
          title="No programs yet"
          body={data.lifts.length === 0
            ? 'Add your lifts on the Maxes tab, then build a program from them.'
            : 'Build a program: pick a goal, your training days and your lifts.'}
        />
      ) : (
        data.programs.map((p) => {
          const active = p.id === data.activeProgramId;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/program/[id]', params: { id: p.id } })}
              style={({ pressed }) => ({
                backgroundColor: c.card, borderRadius: radius.md, padding: space.lg, gap: 4,
                borderWidth: active ? 2 : 1, borderColor: active ? c.primary : c.border, opacity: pressed ? 0.7 : 1,
              })}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: c.text, flex: 1 }}>{p.name}</Text>
                {active ? <Text style={{ fontSize: 12, fontWeight: '700', color: c.primary }}>ACTIVE</Text> : null}
              </View>
              <Text style={{ fontSize: 14, color: c.textMuted }}>
                {GOALS[p.goal].title} · {p.days.length} days/week · {weekLabel(p)}
              </Text>
            </Pressable>
          );
        })
      )}
      <Button
        label="New program"
        disabled={data.lifts.length === 0}
        onPress={() => router.push('/program/new')}
      />
      {data.lifts.length === 0 ? (
        <Button label="Go to Maxes" kind="secondary" onPress={() => router.push('/maxes')} />
      ) : null}
    </Screen>
  );
}
