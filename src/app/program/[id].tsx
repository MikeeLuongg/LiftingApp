// Program details: status, this week's plan for every day, weekly volume, and actions.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { GOALS } from '../../engine/goals';
import { checkProgram, weeklySetsPerMuscle } from '../../engine/program';
import type { Muscle } from '../../engine/types';
import { useStore } from '../../store/StoreProvider';
import { Body, Button, Card, confirm, EmptyState, Heading, Notice, Row, Screen } from '../../ui/components';
import { MUSCLE_LABEL, weekLabel } from '../../ui/labels';
import { PlanPreview } from '../../ui/PlanPreview';

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, dispatch } = useStore();
  const program = data.programs.find((p) => p.id === id);

  if (!program) {
    return <Screen><EmptyState title="Program not found" body="It may have been deleted." /></Screen>;
  }

  const active = program.id === data.activeProgramId;
  const warnings = checkProgram(program, data.lifts);
  const volume = Object.entries(weeklySetsPerMuscle(program, data.lifts)) as [Muscle, number][];

  return (
    <Screen>
      <Stack.Screen options={{ title: program.name }} />
      <Card>
        <Heading>{GOALS[program.goal].title}</Heading>
        <Body muted>{weekLabel(program)} · {program.days.length} days/week</Body>
        <Body muted>Next session: {program.days[program.nextDayIndex]?.name}</Body>
        {program.priorityMuscles?.length ? (
          <Body muted>Priorities: {program.priorityMuscles.map((m) => MUSCLE_LABEL[m]).join(', ')}. Other muscles at maintenance volume.</Body>
        ) : null}
      </Card>

      {warnings.map((w, i) => <Notice key={i}>{w.message}</Notice>)}

      {program.days.map((d, i) => (
        <Card key={i}>
          <Heading>{d.name}{i === program.nextDayIndex ? ' · next' : ''}</Heading>
          <PlanPreview program={program} lifts={data.lifts} dayIndex={i} />
        </Card>
      ))}

      <Card>
        <Heading>Weekly sets per muscle</Heading>
        {volume.sort((a, b) => b[1] - a[1]).map(([m, n]) => (
          <Row key={m} style={{ justifyContent: 'space-between' }}>
            <Body>{MUSCLE_LABEL[m]}{program.priorityMuscles?.includes(m) ? ' · priority' : ''}</Body>
            <Body muted>{n} sets</Body>
          </Row>
        ))}
      </Card>

      {!active ? (
        <Button label="Make active" onPress={() => dispatch({ type: 'setActiveProgram', programId: program.id })} />
      ) : null}
      <Button
        label="Re-sync weights with my maxes"
        kind="secondary"
        onPress={() => confirm(
          'Re-sync weights?',
          'Recalculate every weight in this program from the maxes on your Maxes tab. Use this after updating a max.',
          'Re-sync',
          () => dispatch({ type: 'resyncProgram', programId: program.id }),
          { destructive: false },
        )}
      />
      <Button
        label="Delete program"
        kind="danger"
        onPress={() => confirm('Delete program?', `Delete ${program.name}? This can't be undone.`, 'Delete', () => {
          dispatch({ type: 'deleteProgram', programId: program.id });
          router.back();
        })}
      />
    </Screen>
  );
}
