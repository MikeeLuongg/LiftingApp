// Add or edit a lift: name, max (direct, estimated from a set, or unknown), loading, body region, muscles.
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { LIBRARY_BY_ID, LOADING_LABEL, type Loading } from '../../engine/library';
import { libraryLiftId } from '../../engine/locations';
import { oneRMFromRepMax, round5 } from '../../engine/math';
import { makeId } from '../../engine/program';
import type { Lift, Muscle, Region } from '../../engine/types';
import { isSuspiciousChange, validateLift, validateRepSet } from '../../engine/validate';
import { programsUsingLift } from '../../store/reducer';
import { useStore } from '../../store/StoreProvider';
import {
  Body, Button, Card, Chip, ChipRow, confirm, Field, Heading, Notice, notify, Screen,
} from '../../ui/components';
import { equipmentSummary, MUSCLE_LABEL, MUSCLES } from '../../ui/labels';

const CUSTOM_LOADINGS: Loading[] = ['barbell', 'dumbbell', 'stack', 'plates', 'bodyweight'];

export default function LiftEditor() {
  const { id, libraryId } = useLocalSearchParams<{ id: string; libraryId?: string }>();
  const { data, dispatch } = useStore();
  const existing = data.lifts.find((l) => l.id === id);
  const tpl = existing ? undefined : LIBRARY_BY_ID.get(libraryId ?? '');
  const fromLibrary = !!(existing?.libraryId ?? tpl);

  const [name, setName] = useState(existing?.name ?? tpl?.name ?? '');
  const [loading, setLoading] = useState<Loading>(existing?.loading ?? tpl?.loading ?? 'barbell');
  const [mode, setMode] = useState<'max' | 'set' | 'unknown'>(existing && existing.oneRM <= 0 ? 'unknown' : 'max');
  const [maxText, setMaxText] = useState(existing && existing.oneRM > 0 ? String(existing.oneRM) : '');
  const [startText, setStartText] = useState(String(existing?.startLoad ?? 0));
  const bodyweight = loading === 'bodyweight';
  const perHand = loading === 'dumbbell' || loading === 'kettlebell' ? ' per dumbbell' : '';
  const [setLoad, setSetLoad] = useState('');
  const [setReps, setSetReps] = useState('');
  const [region, setRegion] = useState<Region>(existing?.region ?? tpl?.region ?? 'upper');
  const [primary, setPrimary] = useState<Muscle[]>(existing?.primary ?? tpl?.primary ?? []);
  const [secondary, setSecondary] = useState<Muscle[]>(existing?.secondary ?? tpl?.secondary ?? []);

  const usedBy = existing ? programsUsingLift(data, existing.id) : [];
  const estimated = mode === 'set' && !validateRepSet(Number(setLoad), Number(setReps))
    ? round5(oneRMFromRepMax(Number(setLoad), Number(setReps)))
    : null;

  function toggle(list: Muscle[], m: Muscle, set: (v: Muscle[]) => void, other: Muscle[], setOther: (v: Muscle[]) => void) {
    if (list.includes(m)) set(list.filter((x) => x !== m));
    else { set([...list, m]); setOther(other.filter((x) => x !== m)); }
  }

  function save() {
    let oneRM = 0;
    let startLoad: number | undefined;
    if (bodyweight) {
      startLoad = round5(Number(startText) || 0);
      if (startLoad > 300) return notify('Check your lift', 'That added weight looks like a typo.');
    } else if (mode === 'set') {
      const err = validateRepSet(Number(setLoad), Number(setReps));
      if (err) return notify('Check your set', err);
      oneRM = estimated!;
    } else if (mode === 'max') {
      oneRM = round5(Number(maxText));
    }
    const err = validateLift(name, oneRM, primary.length, bodyweight || mode === 'unknown');
    if (err) return notify('Check your lift', err);

    const base = existing ?? (tpl ? { libraryId: tpl.id, equipment: [...tpl.equipment], pattern: tpl.pattern } : {});
    const lift: Lift = {
      ...base,
      id: existing?.id ?? (tpl ? libraryLiftId(tpl) : makeId('lift')),
      name: name.trim(), oneRM, region, primary, secondary, loading,
      ...(startLoad !== undefined ? { startLoad } : {}),
    };

    const commit = () => {
      dispatch({ type: 'saveLift', lift });
      if (existing && existing.oneRM !== oneRM && usedBy.length > 0) {
        confirm(
          'Update your programs?',
          `${usedBy.map((p) => p.name).join(', ')} ${usedBy.length === 1 ? 'uses' : 'use'} this lift. ${oneRM > 0
            ? `Recalculate its weights from your new max of ${oneRM} lb?`
            : 'Clear its weights so your next workout sets them?'}`,
          'Update',
          () => { usedBy.forEach((p) => dispatch({ type: 'resyncProgram', programId: p.id })); router.back(); },
          { destructive: false, onCancel: () => router.back() },
        );
      } else {
        router.back();
      }
    };

    if (existing && isSuspiciousChange(existing.oneRM, oneRM)) {
      confirm('Big change', `Your max goes from ${existing.oneRM} lb to ${oneRM} lb. Is that right?`, 'Yes, save', commit, { destructive: false });
    } else {
      commit();
    }
  }

  function remove() {
    if (!existing) return;
    confirm('Delete lift?', `Delete ${existing.name}? This can't be undone.`, 'Delete', () => {
      dispatch({ type: 'deleteLift', liftId: existing.id });
      router.back();
    });
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit lift' : 'Add lift' }} />
      <Card>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Back Squat" autoCapitalize="words" />
      </Card>

      <Card>
        <Heading>How it’s loaded</Heading>
        {fromLibrary ? (
          <Body muted>{LOADING_LABEL[loading]} · needs: {equipmentSummary(existing?.equipment ?? tpl?.equipment)}</Body>
        ) : (
          <ChipRow>
            {CUSTOM_LOADINGS.map((l) => <Chip key={l} label={LOADING_LABEL[l]} selected={loading === l} onPress={() => setLoading(l)} />)}
          </ChipRow>
        )}
      </Card>

      {bodyweight ? (
        <Card>
          <Heading>Added weight</Heading>
          <Body muted>
            Bodyweight exercises progress by reps first. When you reach the top of the rep range, the app adds weight (a dumbbell or dip belt) and tracks it from there.
          </Body>
          <Field label="Starting added weight (lb, 0 = bodyweight only)" value={startText} onChangeText={setStartText} keyboardType="number-pad" />
        </Card>
      ) : (
        <Card>
          <Heading>Your max{perHand}</Heading>
          <ChipRow>
            <Chip label="I know my 1-rep max" selected={mode === 'max'} onPress={() => setMode('max')} />
            <Chip label="Estimate from a set" selected={mode === 'set'} onPress={() => setMode('set')} />
            <Chip label="Not sure" selected={mode === 'unknown'} onPress={() => setMode('unknown')} />
          </ChipRow>
          {mode === 'max' ? (
            <Field label={`1-rep max${perHand} (lb)`} value={maxText} onChangeText={setMaxText} keyboardType="number-pad" placeholder="e.g. 315" />
          ) : mode === 'set' ? (
            <>
              <Field label={`Weight${perHand} (lb)`} value={setLoad} onChangeText={setSetLoad} keyboardType="number-pad" placeholder="e.g. 275" />
              <Field label="Reps, to failure or close to it" value={setReps} onChangeText={setSetReps} keyboardType="number-pad" placeholder="e.g. 5" />
              {estimated ? <Body>Estimated 1-rep max: {estimated} lb</Body> : null}
            </>
          ) : (
            <Body muted>
              No problem. In your first workout you pick a weight you can lift for the target reps with the target reps in reserve, and the app works out your max from that set.
            </Body>
          )}
        </Card>
      )}

      <Card>
        <Heading>Body region</Heading>
        <Body muted>Sets the weight jump: +5 lb for upper body, +10 lb for lower body.</Body>
        <ChipRow>
          <Chip label="Upper body" selected={region === 'upper'} onPress={() => setRegion('upper')} />
          <Chip label="Lower body" selected={region === 'lower'} onPress={() => setRegion('lower')} />
        </ChipRow>
      </Card>

      <Card>
        <Heading>Main muscles</Heading>
        <Body muted>Each set counts as 1 set for these muscles.</Body>
        <ChipRow>
          {MUSCLES.map((m) => (
            <Chip key={m} label={MUSCLE_LABEL[m]} selected={primary.includes(m)}
              onPress={() => toggle(primary, m, setPrimary, secondary, setSecondary)} />
          ))}
        </ChipRow>
        <Heading>Helper muscles</Heading>
        <Body muted>Each set counts as half a set for these.</Body>
        <ChipRow>
          {MUSCLES.map((m) => (
            <Chip key={m} label={MUSCLE_LABEL[m]} selected={secondary.includes(m)}
              onPress={() => toggle(secondary, m, setSecondary, primary, setPrimary)} />
          ))}
        </ChipRow>
      </Card>

      <Button label="Save" onPress={save} />
      {existing ? (
        usedBy.length > 0
          ? <Notice kind="info">Used by {usedBy.map((p) => p.name).join(', ')}. Delete those programs first to delete this lift.</Notice>
          : <Button label="Delete lift" kind="danger" onPress={remove} />
      ) : null}
    </Screen>
  );
}
