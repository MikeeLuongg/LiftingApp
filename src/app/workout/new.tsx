// Start a one-off workout: blank, or copied from one of your program days.
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { locationById } from '../../store/reducer';
import { startFreestyle } from '../../store/freestyle';
import { useActiveProgram, useStore } from '../../store/StoreProvider';
import { Body, Button, Card, Chip, ChipRow, Field, Heading, notify, Screen } from '../../ui/components';
import { requestNotificationPermission } from '../../ui/rest';

export default function NewOneOffWorkout() {
  const { data, dispatch } = useStore();
  const active = useActiveProgram();
  const [name, setName] = useState('');
  const [locationId, setLocationId] = useState<string | undefined>(active?.locationId);
  const [from, setFrom] = useState<{ programId: string; dayIndex: number } | null>(null);
  const location = locationById(data, locationId);
  const fromProgram = from ? data.programs.find((p) => p.id === from.programId) : undefined;
  const fromDay = fromProgram?.days[from?.dayIndex ?? -1];
  const defaultName = fromDay ? `${fromDay.name} (one-off)` : 'One-off workout';
  // The program you're using comes first.
  const programs = [...data.programs].sort((a, b) => Number(b.id === data.activeProgramId) - Number(a.id === data.activeProgramId));

  function start() {
    if (data.activeWorkout) return notify('Workout in progress', 'Finish or discard the workout you’ve started first.');
    const workout = startFreestyle(new Date().toISOString(), {
      name: name.trim() || defaultName,
      location,
      lifts: data.lifts,
      from: fromProgram && from ? { program: fromProgram, dayIndex: from.dayIndex } : undefined,
    });
    dispatch({ type: 'startWorkout', workout });
    requestNotificationPermission();
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'One-off workout' }} />
      <Body muted>
        A workout outside your program. It’s saved in your history and records, and fills in any max you haven’t set. Your programs’ weights and schedule don’t change.
      </Body>
      <Card>
        <Field label="Name" value={name} onChangeText={setName} placeholder={defaultName} autoCapitalize="sentences" />
      </Card>
      {data.locations.length > 0 ? (
        <Card>
          <Heading>Where are you training?</Heading>
          <ChipRow>
            {data.locations.map((l) => (
              <Chip key={l.id} label={l.name} selected={location?.id === l.id} onPress={() => setLocationId(l.id)} />
            ))}
            <Chip label="Anywhere" selected={!location} onPress={() => setLocationId(undefined)} />
          </ChipRow>
        </Card>
      ) : null}
      <Card>
        <Heading>Start from</Heading>
        <ChipRow>
          <Chip label="Blank" selected={!from} onPress={() => setFrom(null)} />
        </ChipRow>
        {programs.map((p) => (
          <ChipRow key={p.id}>
            <Body muted>{p.name}:</Body>
            {p.days.map((d, i) => (
              <Chip
                key={i}
                label={d.name}
                selected={from?.programId === p.id && from.dayIndex === i}
                onPress={() => setFrom({ programId: p.id, dayIndex: i })}
              />
            ))}
          </ChipRow>
        ))}
        <Body muted>
          {fromDay
            ? `Starts with ${fromDay.name}’s exercises and current weights. Add, remove or change anything as you go.`
            : 'Add exercises from the library as you go.'}
        </Body>
      </Card>
      <Button label="Start workout" onPress={start} />
    </Screen>
  );
}
