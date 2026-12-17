// Today: your next session. Start it to log sets with the rest timer.
import { router } from 'expo-router';
import { View } from 'react-native';
import { useActiveProgram, useStore } from '../../store/StoreProvider';
import { startWorkout } from '../../store/workout';
import { Body, Button, Card, confirm, EmptyState, Heading, Notice, Row, Screen, Title } from '../../ui/components';
import { weekLabel } from '../../ui/labels';
import { PlanPreview } from '../../ui/PlanPreview';
import { requestNotificationPermission } from '../../ui/rest';
import { WorkoutView } from '../../ui/WorkoutView';

export default function TodayScreen() {
  const { data, dispatch } = useStore();
  const program = useActiveProgram();

  if (data.activeWorkout) return <WorkoutView workout={data.activeWorkout} />;

  if (data.lifts.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="Welcome to LiftLog"
          body="Start by entering your maxes. Then build a program and your workouts will appear here."
          action={<Button label="Enter my maxes" onPress={() => router.push('/maxes')} />}
        />
      </Screen>
    );
  }

  if (!program) {
    return (
      <Screen>
        <EmptyState
          title="No active program"
          body="Build a program from your maxes to see today's workout."
          action={<Button label="New program" onPress={() => router.push('/program/new')} />}
        />
      </Screen>
    );
  }

  const day = program.days[program.nextDayIndex];

  function start() {
    if (!program) return;
    dispatch({ type: 'startWorkout', workout: startWorkout(program, new Date().toISOString()) });
    // Ask once, so the rest timer can alert you when the phone is locked.
    requestNotificationPermission();
  }

  function skip() {
    if (!program) return;
    confirm('Skip this day?', `${day?.name} will be skipped. Your weights won't change.`, 'Skip', () =>
      dispatch({ type: 'skipDay', programId: program.id }), { destructive: false });
  }

  return (
    <Screen>
      <Title>{day?.name ?? 'Next session'}</Title>
      <Body muted>{program.name} · {weekLabel(program)}</Body>

      {program.deloadSuggested ? (
        <Card>
          <Heading>Time for a deload?</Heading>
          <Body muted>
            Your last two sessions were harder than planned on most lifts, a sign that fatigue is building up. A deload week (half the sets, stopping about 4 reps short of failure) lets it clear.
          </Body>
          <Row>
            <View style={{ flex: 1 }}>
              <Button label="Start deload" onPress={() => dispatch({ type: 'startDeload', programId: program.id })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Not now" kind="secondary" onPress={() => dispatch({ type: 'dismissDeload', programId: program.id })} />
            </View>
          </Row>
        </Card>
      ) : null}

      {program.isDeloadWeek ? (
        <Notice kind="info">Deload week: half the sets, stopping about 4 reps short of failure. Your weights won’t change this week.</Notice>
      ) : null}

      <Card>
        <Heading>Plan</Heading>
        <PlanPreview program={program} lifts={data.lifts} dayIndex={program.nextDayIndex} />
      </Card>
      <Button label="Start workout" onPress={start} />
      <Button label="Skip this day" kind="secondary" onPress={skip} />
    </Screen>
  );
}
