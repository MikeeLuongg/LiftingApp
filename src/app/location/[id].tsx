// Add or edit a location: its name, the equipment it has, and its weight limits.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { EQUIPMENT_GROUPS, EQUIPMENT_LABEL, type Equipment } from '../../engine/library';
import { DEFAULT_LIMITS } from '../../engine/locations';
import { makeId } from '../../engine/program';
import type { Location, LocationLimits } from '../../engine/types';
import { useStore } from '../../store/StoreProvider';
import {
  Body, Button, Card, Chip, ChipRow, confirm, Field, Heading, notify, Screen, Stepper,
} from '../../ui/components';

const ALL = Object.keys(EQUIPMENT_LABEL) as Equipment[];

const PRESETS: { label: string; name: string; equipment: Equipment[] }[] = [
  { label: 'Full gym', name: 'Gym', equipment: ALL },
  {
    label: 'Home gym', name: 'Home',
    equipment: ['barbell', 'squatRack', 'flatBench', 'adjustableBench', 'dumbbells', 'pullUpBar'],
  },
  { label: 'Dumbbells only', name: 'Home', equipment: ['dumbbells', 'adjustableBench', 'flatBench'] },
  { label: 'Bodyweight only', name: 'Travel', equipment: [] },
];

export default function LocationEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, dispatch } = useStore();
  const existing = data.locations.find((l) => l.id === id);

  const [name, setName] = useState(existing?.name ?? '');
  const [equipment, setEquipment] = useState<Equipment[]>(existing?.equipment ?? []);
  const [limits, setLimits] = useState<LocationLimits>(existing?.limits ?? DEFAULT_LIMITS);

  const has = (e: Equipment) => equipment.includes(e);
  const toggle = (e: Equipment) => setEquipment(has(e) ? equipment.filter((x) => x !== e) : [...equipment, e]);
  const setLimit = (k: keyof LocationLimits, v: number) => setLimits({ ...limits, [k]: v });
  const usedBy = existing ? data.programs.filter((p) => p.locationId === existing.id) : [];

  function applyPreset(p: (typeof PRESETS)[number]) {
    setEquipment([...p.equipment]);
    if (!name.trim()) setName(p.name);
  }

  function save() {
    if (!name.trim()) return notify('Name this location', 'For example Gym, Home or Hotel.');
    const location: Location = { id: existing?.id ?? makeId('loc'), name: name.trim(), equipment, limits };
    dispatch({ type: 'saveLocation', location });
    router.back();
  }

  function remove() {
    if (!existing) return;
    const note = usedBy.length > 0 ? ` ${usedBy.map((p) => p.name).join(', ')} will keep their weights.` : '';
    confirm('Delete location?', `Delete ${existing.name}?${note}`, 'Delete', () => {
      dispatch({ type: 'deleteLocation', locationId: existing.id });
      router.back();
    });
  }

  const free = has('barbell') || has('trapBar') || has('ezBar') || has('smith') || has('legPress') || has('hackSquat');
  const dumbbells = has('dumbbells') || has('kettlebells');
  const stacks = ['cable', 'latPulldown', 'legCurl', 'legExtension', 'calfMachine', 'chestPress', 'shoulderPress', 'pecDeck', 'hipAbduction']
    .some((e) => has(e as Equipment));

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit location' : 'New location' }} />
      <Card>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Gym, Home, Hotel" autoCapitalize="words" />
      </Card>

      <Card>
        <Heading>Start from</Heading>
        <ChipRow>
          {PRESETS.map((p) => <Chip key={p.label} label={p.label} onPress={() => applyPreset(p)} />)}
        </ChipRow>
      </Card>

      <Card>
        <Heading>Equipment</Heading>
        <Body muted>Tap everything this location has. {equipment.length} selected.</Body>
        {EQUIPMENT_GROUPS.map((g) => (
          <ChipRow key={g.title}>
            {g.items.map((e) => <Chip key={e} label={EQUIPMENT_LABEL[e]} selected={has(e)} onPress={() => toggle(e)} />)}
          </ChipRow>
        ))}
      </Card>

      {free || dumbbells || stacks ? (
        <Card>
          <Heading>Weight limits</Heading>
          <Body muted>Programmed weights are rounded to what you can actually load here.</Body>
          {free ? (
            <>
              <Body>Smallest jump on a barbell or plate machine</Body>
              <ChipRow>
                {[2.5, 5, 10].map((v) => (
                  <Chip key={v} label={v === 2.5 ? '2.5 lb (1.25s)' : v === 5 ? '5 lb (2.5s)' : '10 lb (5s)'}
                    selected={limits.plateStep === v} onPress={() => setLimit('plateStep', v)} />
                ))}
              </ChipRow>
            </>
          ) : null}
          {dumbbells ? (
            <>
              <Stepper label="Heaviest dumbbell (lb)" value={limits.dumbbellMax} min={5} max={200} step={5}
                onChange={(v) => setLimit('dumbbellMax', v)} />
              <Body>Gap between dumbbells</Body>
              <ChipRow>
                {[2.5, 5, 10].map((v) => (
                  <Chip key={v} label={`${v} lb`} selected={limits.dumbbellStep === v} onPress={() => setLimit('dumbbellStep', v)} />
                ))}
              </ChipRow>
            </>
          ) : null}
          {stacks ? (
            <>
              <Body>Gap between plates on cable and machine stacks</Body>
              <ChipRow>
                {[5, 10, 15, 20].map((v) => (
                  <Chip key={v} label={`${v} lb`} selected={limits.stackStep === v} onPress={() => setLimit('stackStep', v)} />
                ))}
              </ChipRow>
            </>
          ) : null}
        </Card>
      ) : null}

      <Button label="Save" onPress={save} />
      {existing ? <Button label="Delete location" kind="danger" onPress={remove} /> : null}
    </Screen>
  );
}
