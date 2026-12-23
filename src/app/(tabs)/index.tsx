// Today: your next session. Start it to log sets with the rest timer.
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { hasEquipment, resolveLibraryLift, substitutesFor } from '../../engine/locations';
import type { Lift } from '../../engine/types';
import { locationById } from '../../store/reducer';
import { useActiveProgram, useStore } from '../../store/StoreProvider';
import { startWorkout, todaysPlan } from '../../store/workout';
import { Body, Button, Card, Chip, ChipRow, confirm, EmptyState, Heading, Notice, Row, Screen, Title } from '../../ui/components';
import { weekLabel } from '../../ui/labels';
import { PlanPreview } from '../../ui/PlanPreview';
import { requestNotificationPermission } from '../../ui/rest';
import { useColors } from '../../ui/theme';
import { WorkoutView } from '../../ui/WorkoutView';

export default function TodayScreen() {
  const { data, dispatch } = useStore();
  const c = useColors();
  const program = useActiveProgram();
  /** undefined = the program's location; null = anywhere. */
  const [chosenLocation, setChosenLocation] = useState<string | null | undefined>(undefined);
  /** Per exercise slot: a library exercise id to swap in, 'skip' or 'keep'. */
  const [swapChoice, setSwapChoice] = useState<Record<string, string>>({});

  if (data.activeWorkout) return <WorkoutView workout={data.activeWorkout} />;

  if (data.lifts.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="Welcome to LiftLog"
          body="Build a program: pick a goal and choose exercises from the library. Your workouts will appear here."
          action={(
            <View style={{ gap: 8, alignSelf: 'stretch' }}>
              <Button label="New program" onPress={() => router.push('/program/new')} />
              <Button label="Start a one-off workout" kind="secondary" onPress={() => router.push('/workout/new')} />
            </View>
          )}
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
          action={(
            <View style={{ gap: 8, alignSelf: 'stretch' }}>
              <Button label="New program" onPress={() => router.push('/program/new')} />
              <Button label="Start a one-off workout" kind="secondary" onPress={() => router.push('/workout/new')} />
            </View>
          )}
        />
      </Screen>
    );
  }

  const day = program.days[program.nextDayIndex];
  const location = chosenLocation === null ? undefined : locationById(data, chosenLocation ?? program.locationId);

  // Exercises today's location can't do, with the swaps on offer.
  const missing = (day?.slots ?? []).flatMap((slot) => {
    const lift = data.lifts.find((l) => l.id === slot.liftId);
    if (!lift || hasEquipment(lift, location)) return [];
    const subs = substitutesFor(lift, location, data.lifts);
    const stored = swapChoice[slot.id];
    const valid = stored === 'skip' || stored === 'keep' || subs.some((e) => e.id === stored);
    const choice = valid ? stored : (subs[0]?.id ?? 'keep');
    return [{ slot, lift, subs, choice }];
  });
  const newLifts: Lift[] = [];
  const swaps: Record<string, Lift | 'skip'> = {};
  for (const m of missing) {
    if (m.choice === 'keep') continue;
    if (m.choice === 'skip') { swaps[m.slot.id] = 'skip'; continue; }
    const e = m.subs.find((x) => x.id === m.choice);
    if (!e) continue;
    const { lift, isNew } = resolveLibraryLift(data.lifts, e);
    if (isNew && !newLifts.some((l) => l.id === lift.id)) newLifts.push(lift);
    swaps[m.slot.id] = lift;
  }
  const allLifts = [...data.lifts, ...newLifts];
  const plan = todaysPlan(program, { lifts: allLifts, location, swaps });

  function start() {
    if (!program) return;
    for (const lift of newLifts) dispatch({ type: 'saveLift', lift });
    dispatch({ type: 'startWorkout', workout: startWorkout(program, new Date().toISOString(), { lifts: allLifts, location, swaps }) });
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

      {data.locations.length > 0 ? (
        <Card>
          <Heading>Where are you training?</Heading>
          <ChipRow>
            {data.locations.map((l) => (
              <Chip key={l.id} label={l.name} selected={location?.id === l.id} onPress={() => setChosenLocation(l.id)} />
            ))}
            <Chip label="Anywhere" selected={!location} onPress={() => setChosenLocation(null)} />
          </ChipRow>
        </Card>
      ) : null}

      {missing.map((m) => (
        <Card key={m.slot.id}>
          <Heading>Swap {m.lift.name}?</Heading>
          <Body muted>
            {location?.name} doesn’t have the equipment for it. {m.subs.length > 0 ? 'These work the same movement:' : 'Nothing here works the same movement.'}
          </Body>
          <ChipRow>
            {m.subs.map((e) => (
              <Chip key={e.id} label={e.name} selected={m.choice === e.id} onPress={() => setSwapChoice({ ...swapChoice, [m.slot.id]: e.id })} />
            ))}
            <Chip label="Skip it today" selected={m.choice === 'skip'} onPress={() => setSwapChoice({ ...swapChoice, [m.slot.id]: 'skip' })} />
            <Chip label="Do it anyway" selected={m.choice === 'keep'} onPress={() => setSwapChoice({ ...swapChoice, [m.slot.id]: 'keep' })} />
          </ChipRow>
          {m.choice !== 'skip' && m.choice !== 'keep' ? (
            <Text style={{ fontSize: 13, color: c.textMuted }}>
              A swap is logged in your history but doesn’t change your {m.lift.name} plan.
            </Text>
          ) : null}
        </Card>
      ))}

      <Card>
        <Heading>Plan</Heading>
        {plan.length > 0
          ? <PlanPreview program={program} lifts={allLifts} dayIndex={program.nextDayIndex} plan={plan} />
          : <Body muted>Every exercise is skipped today.</Body>}
      </Card>
      <Button label="Start workout" onPress={start} disabled={plan.length === 0} />
      <Button label="Skip this day" kind="secondary" onPress={skip} />
      <Button label="Start a one-off workout instead" kind="secondary" onPress={() => router.push('/workout/new')} />
    </Screen>
  );
}
