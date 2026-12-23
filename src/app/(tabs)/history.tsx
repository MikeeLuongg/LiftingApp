// History: every finished workout, newest first.
import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { outcomeCounts, setsDone } from '../../store/stats';
import { useStore } from '../../store/StoreProvider';
import { Button, EmptyState, Screen } from '../../ui/components';
import { radius, space, useColors } from '../../ui/theme';

export default function HistoryScreen() {
  const { data } = useStore();
  const c = useColors();
  const sessions = [...data.sessions].reverse();

  return (
    <Screen>
      {sessions.length === 0 ? (
        <EmptyState title="No workouts yet" body="Finished workouts show up here, with what changed after each one." />
      ) : sessions.map((s) => {
        const o = outcomeCounts(s);
        const date = new Date(s.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        const changes = [
          o.increase ? `▲ ${o.increase} up` : '',
          o.hold ? `● ${o.hold} same` : '',
          o.decrease ? `▼ ${o.decrease} down` : '',
        ].filter(Boolean).join('  ');
        return (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })}
            style={({ pressed }) => ({
              backgroundColor: c.card, borderRadius: radius.md, padding: space.lg, gap: 4,
              borderWidth: 1, borderColor: c.border, opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{date} · {s.dayName}</Text>
            <Text style={{ fontSize: 14, color: c.textMuted }}>
              {s.freestyle ? 'One-off workout' : `${s.programName} · ${s.isDeload ? 'deload' : `week ${s.week}`}`} · {setsDone(s)} sets
            </Text>
            {changes ? <Text style={{ fontSize: 14, color: c.text }}>{changes}</Text> : null}
          </Pressable>
        );
      })}
      <Button label="Back up or restore your data" kind="secondary" onPress={() => router.push('/backup')} />
    </Screen>
  );
}
