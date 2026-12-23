// Workout summary: what you did, and why each weight changes for next time.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import type { Outcome } from '../../engine/types';
import { weightDirection } from '../../store/stats';
import { useStore } from '../../store/StoreProvider';
import { Body, Button, Card, confirm, EmptyState, Heading, Notice, Row, Screen, Title } from '../../ui/components';
import { formatLoad, formatSets } from '../../ui/labels';
import { space, useColors } from '../../ui/theme';

const OUTCOME: Record<Outcome, { icon: string; text: string }> = {
  increase: { icon: '▲', text: 'Weight up' },
  hold: { icon: '●', text: 'Same weight, more reps' },
  decrease: { icon: '▼', text: 'Weight down' },
};

export default function SessionSummary() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, dispatch } = useStore();
  const c = useColors();
  const session = data.sessions.find((s) => s.id === id);
  if (!session) return <Screen><EmptyState title="Workout not found" body="It may have been deleted." /></Screen>;

  const program = data.programs.find((p) => p.id === session.programId);
  const outcomeColor = (o: Outcome) => (o === 'increase' ? c.success : o === 'decrease' ? c.danger : c.primary);
  const date = new Date(session.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  const liftIds = Object.keys(session.e1rmAfter);
  const liftOf = (liftId: string) => data.lifts.find((l) => l.id === liftId);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Workout summary' }} />
      <Title>{session.dayName}</Title>
      <Body muted>{date} · {session.freestyle ? 'One-off workout' : `${session.programName} · ${session.isDeload ? 'deload week' : `block ${session.block}, week ${session.week}`}`}</Body>
      {session.freestyle ? (
        <Notice kind="info">One-off workouts are saved in your history and records. They don’t change your programs.</Notice>
      ) : null}

      {program?.deloadSuggested ? (
        <Card>
          <Heading>Time for a deload?</Heading>
          <Body muted>Your last two sessions were harder than planned on most lifts. A deload week lets fatigue clear before you push again.</Body>
          <Row>
            <View style={{ flex: 1 }}><Button label="Start deload" onPress={() => dispatch({ type: 'startDeload', programId: program.id })} /></View>
            <View style={{ flex: 1 }}><Button label="Not now" kind="secondary" onPress={() => dispatch({ type: 'dismissDeload', programId: program.id })} /></View>
          </Row>
        </Card>
      ) : null}

      {session.isDeload ? <Notice kind="info">Deload sessions don’t change your weights.</Notice> : null}

      {session.groups.map((g, i) => {
        const adj = session.adjustments.find((a) => a.slotId === g.planned.slotId && a.groupIndex === g.planned.groupIndex);
        return (
          <Card key={i}>
            <Heading>{g.liftName} · {g.label}</Heading>
            <Body muted>Planned: {g.planned.sets} × {g.planned.reps} @ {g.planned.calibrate ? 'your pick' : formatLoad(g.planned.load, liftOf(g.liftId))}, RIR {g.planned.rir}</Body>
            <Body>Did: {formatSets(g.sets, liftOf(g.liftId))}</Body>
            {adj ? (
              <View style={{ gap: 4, marginTop: space.xs }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: outcomeColor(weightDirection(adj)) }}>
                  {g.planned.swappedFrom
                    ? '● Swapped in today'
                    : `${OUTCOME[weightDirection(adj)].icon} ${OUTCOME[weightDirection(adj)].text}: next time ${formatLoad(adj.newLoad, liftOf(g.liftId))} × ${adj.newTargetReps}`}
                </Text>
                <Body muted>Why: {adj.reason}</Body>
              </View>
            ) : g.sets.length === 0 ? <Body muted>Not logged, so nothing changes.</Body> : null}
          </Card>
        );
      })}

      {liftIds.length > 0 && !session.isDeload ? (
        <Card>
          <Heading>Estimated max</Heading>
          {liftIds.map((l) => {
            const before = session.e1rmBefore[l];
            const after = session.e1rmAfter[l];
            const name = session.groups.find((g) => g.liftId === l)?.liftName ?? l;
            const diff = after - (before ?? after);
            return (
              <Row key={l} style={{ justifyContent: 'space-between' }}>
                <Body>{name}</Body>
                <Body muted={diff === 0}>{before ?? '–'} → {after} lb{diff !== 0 ? ` (${diff > 0 ? '+' : ''}${diff})` : ''}</Body>
              </Row>
            );
          })}
          <Body muted>Based on your weight, reps and RIR. One session moves it at most 5%.</Body>
        </Card>
      ) : null}

      <Button label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Button
        label="Delete workout"
        kind="secondary"
        onPress={() => confirm(
          'Delete workout?',
          'This removes it from your history and charts. Weight changes it already made to your program stay.',
          'Delete',
          () => { dispatch({ type: 'deleteSession', sessionId: session.id }); router.back(); },
        )}
      />
    </Screen>
  );
}
