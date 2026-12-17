// Today: your next session. Logging sets and the rest timer arrive in Phase 3.
import { router } from 'expo-router';
import { useActiveProgram, useStore } from '../../store/StoreProvider';
import { Body, Button, Card, EmptyState, Heading, Notice, Screen, Title } from '../../ui/components';
import { PlanPreview } from '../../ui/PlanPreview';
import { weekLabel } from '../../ui/labels';

export default function TodayScreen() {
  const { data } = useStore();
  const program = useActiveProgram();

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
  return (
    <Screen>
      <Title>{day?.name ?? 'Next session'}</Title>
      <Body muted>{program.name} · {weekLabel(program)}</Body>
      {program.isDeloadWeek ? (
        <Notice kind="info">Deload week: half the sets, stopping about 4 reps short of failure. This lets fatigue clear before the next block.</Notice>
      ) : null}
      <Card>
        <Heading>Plan</Heading>
        <PlanPreview program={program} lifts={data.lifts} dayIndex={program.nextDayIndex} />
      </Card>
      <Notice kind="info">Logging your sets and the rest timer come in the next update.</Notice>
    </Screen>
  );
}
