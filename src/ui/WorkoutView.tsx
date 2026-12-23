// The workout in progress: log weight, reps and RIR for each set, with the rest timer.
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { liftLoading, stepFor } from '../engine/locations';
import type { Lift, PlannedGroup } from '../engine/types';
import { makeId } from '../engine/program';
import { locationById } from '../store/reducer';
import { useStore } from '../store/StoreProvider';
import { completeFreestyle, DEFAULT_SPEC, defaultRest, type ExerciseSpec } from '../store/freestyle';
import { completeWorkout, countSets, type ActiveWorkout, type WorkoutSet } from '../store/workout';
import { ExercisePicker } from './ExercisePicker';
import { Body, Button, Card, Chip, ChipRow, confirm, Heading, notify, Screen, Stepper, Title } from './components';
import { formatLoad, formatRest, weekLabel } from './labels';
import { RestBar, useRestControls } from './RestBar';
import { cancelRestEnd, tap } from './rest';
import { radius, space, useColors } from './theme';

const RIR_CHOICES = [0, 1, 2, 3, 4];

// Keep the screen on during a workout (a no-op in the browser test build).
const useKeepScreenOn = Platform.OS === 'web' ? () => {} : useKeepAwake;

/** What to aim for, in plain words. */
export function guidance(p: PlannedGroup): string {
  const reps = p.reps < p.repMax ? `${p.reps} reps (up to ${p.repMax} if it moves well)` : `${p.reps} reps`;
  if (p.calibrate) {
    return `Pick a weight you can lift for ${p.reps} reps with about ${p.rir} left in the tank. Your first set sets your max for this lift and the weight for the rest.`;
  }
  if (p.label.includes('deload')) return `Easy week: ${p.reps} reps, stopping about 4 reps short of failure.`;
  const after = ' Log the reps and RIR you really got: the next sets adjust to them.';
  if (p.rir === 0) return `Aim for ${reps}, going to the last rep you can do with good form.${after}`;
  return `Aim for ${reps}, stopping with about ${p.rir} rep${p.rir === 1 ? '' : 's'} left in the tank.${after}`;
}

function MiniStepper({ value, onChange, step, min, max, suffix, label }: {
  value: number; onChange: (v: number) => void; step: number; min: number; max: number; suffix: string; label: string;
}) {
  const c = useColors();
  // While typing, show the draft; otherwise show the current value. Every valid keystroke is saved
  // right away: on iPhone, tapping Done with the keyboard still open fires before the field loses
  // focus, so saving only on blur would mark the set done with the old numbers.
  const [draft, setDraft] = useState<string | null>(null);
  const parse = (t: string) => (Number.isInteger(step) ? Math.round(Number(t)) : Math.round(Number(t) * 100) / 100);
  const valid = (t: string) => t.trim() !== '' && Number.isFinite(parse(t)) && parse(t) >= min && parse(t) <= max;
  const type = (t: string) => {
    setDraft(t);
    if (valid(t) && parse(t) !== value) onChange(parse(t));
  };
  const commit = () => setDraft(null);
  const btn = (sign: '−' | '+', next: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sign === '−' ? 'Decrease' : 'Increase'} ${label}`}
      onPress={() => { if (next >= min && next <= max) { tap(); onChange(next); } }}
      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={{ fontSize: 20, color: c.text }}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {btn('−', value - step)}
      <View style={{ alignItems: 'center' }}>
        <TextInput
          accessibilityLabel={label}
          value={draft ?? String(value)}
          onChangeText={type}
          onEndEditing={commit}
          onBlur={commit}
          keyboardType={Number.isInteger(step) ? 'number-pad' : 'decimal-pad'}
          selectTextOnFocus
          style={{ width: 48, textAlign: 'center', fontSize: 18, fontWeight: '700', color: c.text, padding: 0 }}
        />
        <Text style={{ fontSize: 11, color: c.textMuted }}>{suffix}</Text>
      </View>
      {btn('+', value + step)}
    </View>
  );
}

function SetRow({ index, set, onChange, onDone, lift, step }: {
  index: number; set: WorkoutSet; onChange: (patch: Partial<WorkoutSet>) => void; onDone: () => void;
  lift: Lift | undefined; step: number;
}) {
  const loading = liftLoading(lift);
  const suffix = loading === 'bodyweight' ? 'lb added' : loading === 'dumbbell' || loading === 'kettlebell' ? 'lb each' : 'lb';
  const c = useColors();
  if (set.done) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Tap to edit this set"
        onPress={() => onChange({ done: false })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: c.border }}
      >
        <Text style={{ fontSize: 16, color: c.success, fontWeight: '700' }}>✓</Text>
        <Text style={{ fontSize: 15, color: c.text, flex: 1 }}>
          Set {index + 1} · {formatLoad(set.load, lift)} × {set.reps} · RIR {set.rir === 4 ? '4+' : set.rir}
        </Text>
        <Text style={{ fontSize: 13, color: c.textMuted }}>Edit</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: c.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: c.text, width: 40 }}>Set {index + 1}</Text>
        <MiniStepper label={`Set ${index + 1} weight`} value={set.load} step={step} min={0} max={1500} suffix={suffix} onChange={(load) => onChange({ load })} />
        <MiniStepper label={`Set ${index + 1} reps`} value={set.reps} step={1} min={0} max={50} suffix="reps" onChange={(reps) => onChange({ reps })} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ fontSize: 13, color: c.textMuted, width: 40 }}>RIR</Text>
        {RIR_CHOICES.map((r) => {
          const selected = set.rir === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityLabel={`Set ${index + 1}: ${r === 4 ? '4 or more' : r} reps in reserve`}
              accessibilityState={{ selected }}
              onPress={() => onChange({ rir: r })}
              style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.primary : c.chip }}
            >
              <Text style={{ color: selected ? c.primaryText : c.text, fontWeight: '600' }}>{r === 4 ? '4+' : r}</Text>
            </Pressable>
          );
        })}
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Mark set ${index + 1} done`}
          onPress={onDone}
          style={({ pressed }) => ({ backgroundColor: c.success, borderRadius: radius.sm, paddingVertical: 8, paddingHorizontal: 12, opacity: pressed ? 0.7 : 1 })}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>Done</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function WorkoutView({ workout }: { workout: ActiveWorkout }) {
  useKeepScreenOn();
  const { data, dispatch } = useStore();
  const c = useColors();
  const rest = useRestControls();
  const program = data.programs.find((p) => p.id === workout.programId);
  const liftOf = (id: string) => data.lifts.find((l) => l.id === id);
  const nameOf = (id: string) => liftOf(id)?.name ?? 'Deleted lift';
  const location = locationById(data, workout.locationId);
  const { done, total } = countSets(workout);
  const freestyle = !!workout.freestyle;
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState<{ lift: Lift; isNew: boolean } | null>(null);
  const [spec, setSpec] = useState<ExerciseSpec>(DEFAULT_SPEC);
  const [restPicked, setRestPicked] = useState(false);

  function chooseExercise(lift: Lift, isNew: boolean) {
    setPicking(false);
    setAdding({ lift, isNew });
    setSpec(DEFAULT_SPEC);
    setRestPicked(false);
  }

  function confirmAdd() {
    if (!adding) return;
    dispatch({ type: 'addExercise', lift: adding.lift, isNew: adding.isNew, spec });
    setAdding(null);
  }

  function removeGroup(gi: number) {
    const g = workout.groups[gi];
    const logged = g.sets.some((s) => s.done);
    confirm('Remove exercise?', logged ? `Remove ${nameOf(g.plan.liftId)} and the sets you logged for it?` : `Remove ${nameOf(g.plan.liftId)}?`, 'Remove',
      () => dispatch({ type: 'removeExercise', groupIndex: gi }));
  }

  function markDone(gi: number, si: number) {
    const g = workout.groups[gi];
    if (g.plan.calibrate && g.sets[si].load <= 0) {
      return notify('What weight did you use?', 'Enter the weight for this set first, so the app can work out your max.');
    }
    tap();
    dispatch({ type: 'completeSet', groupIndex: gi, setIndex: si });
    if (done + 1 < total) rest.start(workout.groups[gi].plan.restSec);
    else rest.skip();
  }

  function finish() {
    if (done === 0) return notify('Nothing logged yet', 'Mark at least one set as done, or discard the workout.');
    const go = () => {
      if (freestyle) {
        const r = completeFreestyle(data.lifts, workout, makeId('sess'), new Date().toISOString());
        if (!r) return;
        cancelRestEnd();
        dispatch({ type: 'finishFreestyle', ...r });
        router.push({ pathname: '/session/[id]', params: { id: r.session.id } });
        return;
      }
      const result = completeWorkout(data.programs, data.lifts, workout, makeId('sess'), new Date().toISOString(), location);
      if (!result) return notify('Could not finish', 'This program changed since the workout started. Discard this workout and start again.');
      cancelRestEnd();
      dispatch({ type: 'finishWorkout', ...result });
      router.push({ pathname: '/session/[id]', params: { id: result.session.id } });
    };
    if (done < total) {
      confirm('Finish workout?', `${total - done} set${total - done === 1 ? ' is' : 's are'} not marked done. They'll be skipped and won't count toward your next weights.`, 'Finish', go, { destructive: false });
    } else go();
  }

  function discard() {
    confirm('Discard workout?', "Nothing from this workout will be saved, and your weights won't change.", 'Discard', () => {
      cancelRestEnd();
      dispatch({ type: 'discardWorkout' });
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen>
        <Title>{freestyle ? (workout.name || 'One-off workout') : (program?.days[workout.dayIndex]?.name ?? 'Workout')}</Title>
        <Body muted>
          {freestyle ? 'One-off · ' : program ? `${program.name} · ${weekLabel(program)} · ` : ''}{location ? `${location.name} · ` : ''}{done} of {total} sets done
        </Body>
        {freestyle && workout.groups.length === 0 ? <Body muted>Add your first exercise to get started.</Body> : null}
        {workout.groups.map((g, gi) => {
          const firstOfSlot = gi === 0 || workout.groups[gi - 1].plan.slotId !== g.plan.slotId;
          const lift = liftOf(g.plan.liftId);
          return (
            <Card key={`${g.plan.slotId}-${g.plan.groupIndex}`}>
              {firstOfSlot ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
                  <View style={{ flex: 1 }}><Heading>{nameOf(g.plan.liftId)}</Heading></View>
                  {freestyle ? <Chip label="✕" onPress={() => removeGroup(gi)} /> : null}
                </View>
              ) : null}
              {firstOfSlot && g.plan.swappedFrom ? <Body muted>Instead of {nameOf(g.plan.swappedFrom)} today</Body> : null}
              <Text style={{ fontSize: 14, fontWeight: '600', color: c.primary }}>
                {g.plan.label} · {g.plan.sets} × {g.plan.reps} @ {g.plan.calibrate ? 'your pick' : formatLoad(g.plan.load, lift)} · rest {formatRest(g.plan.restSec)}
              </Text>
              <Body muted>{guidance(g.plan)}</Body>
              {g.plan.note ? <Text style={{ fontSize: 13, color: c.warning }}>{g.plan.note}</Text> : null}
              {g.note ? <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, fontWeight: '600', color: c.primary }}>↻ {g.note}</Text> : null}
              {g.sets.map((s, si) => (
                <SetRow
                  key={si}
                  index={si}
                  set={s}
                  onChange={(patch) => dispatch({ type: 'updateSet', groupIndex: gi, setIndex: si, patch })}
                  onDone={() => markDone(gi, si)}
                  lift={lift}
                  step={stepFor(liftLoading(lift), location)}
                />
              ))}
              {freestyle ? <Button label="+ Add set" kind="secondary" onPress={() => dispatch({ type: 'addSet', groupIndex: gi })} /> : null}
            </Card>
          );
        })}
        {freestyle && adding ? (
          <Card>
            <Heading>Add {adding.lift.name}</Heading>
            <Stepper label="Sets" value={spec.sets} min={1} max={10} onChange={(v) => setSpec({ ...spec, sets: v })} />
            <Stepper label="Reps" value={spec.reps} min={1} max={30}
              onChange={(v) => setSpec({ ...spec, reps: v, restSec: restPicked ? spec.restSec : defaultRest(v) })} />
            <Body muted>Reps in reserve (how many you leave in the tank)</Body>
            <ChipRow>
              {RIR_CHOICES.map((r) => <Chip key={r} label={r === 4 ? '4+' : String(r)} selected={spec.rir === r} onPress={() => setSpec({ ...spec, rir: r })} />)}
            </ChipRow>
            <Body muted>Rest</Body>
            <ChipRow>
              {[60, 90, 120, 180, 240].map((sec) => (
                <Chip key={sec} label={formatRest(sec)} selected={spec.restSec === sec} onPress={() => { setSpec({ ...spec, restSec: sec }); setRestPicked(true); }} />
              ))}
            </ChipRow>
            <Button label="Add exercise" onPress={confirmAdd} />
            <Button label="Cancel" kind="secondary" onPress={() => setAdding(null)} />
          </Card>
        ) : null}
        {freestyle && !adding ? <Button label="+ Add exercise from library" kind="secondary" onPress={() => setPicking(true)} /> : null}
        {freestyle ? (
          <ExercisePicker visible={picking} lifts={data.lifts} location={location} onPick={chooseExercise} onClose={() => setPicking(false)} />
        ) : null}
        <Button label="Finish workout" onPress={finish} />
        <Button label="Discard workout" kind="secondary" onPress={discard} />
      </Screen>
      <RestBar />
    </View>
  );
}
