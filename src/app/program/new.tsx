// Program wizard: Goal -> Setup -> Focus (main lifts, priority muscles, auto-build) -> Days -> Review.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  buildProgram, estimateSlotSeconds, MAX_PRIORITY_MUSCLES, splitName, volumeKind, weeklyTarget,
} from '../../engine/builder';
import { GOALS } from '../../engine/goals';
import { LIBRARY_BY_ID } from '../../engine/library';
import { hasEquipment, isBodyweight, resolveLibraryLift } from '../../engine/locations';
import { suggestedRole } from '../../engine/presets';
import { checkProgram, createProgram, makeId, weeklySetsPerMuscle } from '../../engine/program';
import type { Goal, Lift, Muscle, Role } from '../../engine/types';
import { locationById } from '../../store/reducer';
import { useStore } from '../../store/StoreProvider';
import { ExercisePicker } from '../../ui/ExercisePicker';
import {
  Body, Button, Card, Chip, ChipRow, confirm, Field, Heading, Notice, notify, Row, Screen, Stepper, Title,
} from '../../ui/components';
import { formatRest, MUSCLE_LABEL, MUSCLES } from '../../ui/labels';
import { PlanPreview } from '../../ui/PlanPreview';
import { radius, space, useColors } from '../../ui/theme';

interface DraftSlot { key: string; liftId: string; role: Role }
interface DraftDay { name: string; slots: DraftSlot[] }

const STEPS = ['Goal', 'Setup', 'Focus', 'Days', 'Review'];
const DAYS_STEP = 3;
const REVIEW_STEP = 4;
/** One-tap main lift suggestions. */
const BIG_LIFTS = ['back-squat', 'bench-press', 'deadlift', 'overhead-press'];
const GOAL_ORDER: Goal[] = ['strength', 'hypertrophy', 'powerbuilding'];

function describe(goal: Goal, role: Role): string {
  return GOALS[goal].groups[role]
    .map((g) => `${g.label === 'Working' ? '' : `${g.label} `}${g.sets} × ${g.repMin}-${g.repMax}, RIR ${g.rirStart}→${g.rirEnd}, rest ${formatRest(g.restSec)}`)
    .join(' + ');
}

export default function NewProgram() {
  const { data, dispatch } = useStore();
  const c = useColors();
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [name, setName] = useState('');
  const [nameEdited, setNameEdited] = useState(false);
  const [blockWeeks, setBlockWeeks] = useState(5);
  const [days, setDays] = useState<DraftDay[]>([
    { name: 'Day 1', slots: [] }, { name: 'Day 2', slots: [] }, { name: 'Day 3', slots: [] },
  ]);
  /** Day index to add an exercise to, or 'main' to pick a main lift. */
  const [pickerFor, setPickerFor] = useState<number | 'main' | null>(null);
  const [makeActive, setMakeActive] = useState(true);
  const [locationId, setLocationId] = useState<string | undefined>(data.locations[0]?.id);
  const location = locationById(data, locationId);
  const [minutes, setMinutes] = useState(75);
  const [mainIds, setMainIds] = useState<string[]>([]);
  const [priority, setPriority] = useState<Muscle[]>([]);
  /** Lifts made from the library in this wizard; saved only when the program is created. */
  const [pending, setPending] = useState<Lift[]>([]);
  const [buildNotes, setBuildNotes] = useState<string[]>([]);

  const allLifts = useMemo(() => [...data.lifts, ...pending.filter((p) => !data.lifts.some((l) => l.id === p.id))], [data.lifts, pending]);
  const liftById = (id: string) => allLifts.find((l) => l.id === id);
  const liftName = (id: string) => liftById(id)?.name ?? '?';
  const mains = mainIds.map(liftById).filter((l): l is Lift => !!l);

  function keep(lift: Lift, isNew: boolean) {
    if (isNew && !pending.some((p) => p.id === lift.id)) setPending((prev) => [...prev, lift]);
  }

  function togglePriority(m: Muscle) {
    if (priority.includes(m)) setPriority(priority.filter((x) => x !== m));
    else if (priority.length >= MAX_PRIORITY_MUSCLES) notify('Up to 3 priorities', 'Prioritizing a few muscles at a time lets each one get enough sets and recovery.');
    else setPriority([...priority, m]);
  }

  function addMain(lift: Lift, isNew: boolean) {
    keep(lift, isNew);
    if (!mainIds.includes(lift.id)) setMainIds([...mainIds, lift.id]);
    setPickerFor(null);
  }

  function autoBuild() {
    if (!goal) return;
    const run = () => {
      const r = buildProgram({ goal, days: days.length, minutes, mainLifts: mains, priority, location, lifts: allLifts });
      setPending((prev) => [...prev, ...r.newLifts.filter((l) => !prev.some((p) => p.id === l.id))]);
      setDays(r.days.map((d) => ({ name: d.name, slots: d.slots.map((x) => ({ key: makeId('draft'), liftId: x.lift.id, role: x.role })) })));
      setBuildNotes(r.notes);
      setStep(DAYS_STEP);
    };
    if (days.some((d) => d.slots.length > 0)) {
      confirm('Replace your days?', 'Building replaces the exercises you already added.', 'Build', run, { destructive: false });
    } else run();
  }

  function dayMinutes(d: DraftDay): number {
    if (!goal) return 0;
    return Math.round(d.slots.reduce((a, x) => a + estimateSlotSeconds(GOALS[goal].groups[x.role], x.role), 0) / 60);
  }

  function chooseGoal(g: Goal) {
    setGoal(g);
    if (!nameEdited) {
      const month = new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });
      setName(`${GOALS[g].title} · ${month}`);
    }
  }

  function setDayCount(n: number) {
    setDays((prev) => n > prev.length
      ? [...prev, ...Array.from({ length: n - prev.length }, (_, i) => ({ name: `Day ${prev.length + i + 1}`, slots: [] }))]
      : prev.slice(0, n));
  }

  function updateDay(i: number, f: (d: DraftDay) => DraftDay) {
    setDays((prev) => prev.map((d, j) => (j === i ? f(d) : d)));
  }

  function addSlot(dayIdx: number, lift: Lift, isNew: boolean) {
    keep(lift, isNew);
    updateDay(dayIdx, (d) => ({
      ...d, slots: [...d.slots, { key: makeId('draft'), liftId: lift.id, role: suggestedRole(lift.name, d.slots.length === 0) }],
    }));
    setPickerFor(null);
  }

  function moveSlot(dayIdx: number, from: number, to: number) {
    updateDay(dayIdx, (d) => {
      if (to < 0 || to >= d.slots.length) return d;
      const slots = [...d.slots];
      const [s] = slots.splice(from, 1);
      slots.splice(to, 0, s);
      return { ...d, slots };
    });
  }

  const preview = useMemo(() => {
    if (!goal || days.some((d) => d.slots.length === 0)) return null;
    if (days.some((d) => d.slots.some((s) => !allLifts.some((l) => l.id === s.liftId)))) return null;
    return createProgram({
      name: name.trim() || GOALS[goal].title, goal, blockWeeks, locationId: location?.id,
      priorityMuscles: priority, sessionMinutes: minutes,
      days: days.map((d) => ({ name: d.name.trim() || 'Day', slots: d.slots.map(({ liftId, role }) => ({ liftId, role })) })),
    }, allLifts, location);
  }, [goal, name, blockWeeks, days, allLifts, location, priority, minutes]);

  function next() {
    if (step === 0 && !goal) return notify('Pick a goal', 'Choose what this program should focus on.');
    if (step === 1 && !name.trim()) return notify('Name your program', 'Give the program a name.');
    if (step === DAYS_STEP) {
      const empty = days.findIndex((d) => d.slots.length === 0);
      if (empty >= 0) return notify('Add exercises', `${days[empty].name || `Day ${empty + 1}`} has no exercises yet.`);
    }
    setStep(step + 1);
  }

  function create() {
    if (!preview) return;
    const used = new Set(days.flatMap((d) => d.slots.map((x) => x.liftId)));
    for (const lift of pending) if (used.has(lift.id) && !data.lifts.some((l) => l.id === lift.id)) dispatch({ type: 'saveLift', lift });
    dispatch({ type: 'addProgram', program: preview, makeActive });
    router.replace({ pathname: '/program/[id]', params: { id: preview.id } });
  }

  return (
    <Screen>
      {/* Step indicator */}
      <Row style={{ justifyContent: 'space-between' }}>
        {STEPS.map((s, i) => (
          <Text key={s} style={{ fontSize: 13, fontWeight: i === step ? '700' : '500', color: i === step ? c.primary : c.textMuted }}>
            {i + 1}. {s}
          </Text>
        ))}
      </Row>

      {step === 0 ? (
        <>
          <Title>What’s the goal?</Title>
          <Body muted>You choose a goal each time you start a program. It sets the reps, effort, rest and volume targets.</Body>
          {GOAL_ORDER.map((g) => {
            const selected = goal === g;
            return (
              <Pressable
                key={g}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => chooseGoal(g)}
                style={{
                  backgroundColor: c.card, borderRadius: radius.md, padding: space.lg, gap: space.xs,
                  borderWidth: 2, borderColor: selected ? c.primary : c.border,
                }}
              >
                <Heading>{GOALS[g].title}</Heading>
                <Body muted>{GOALS[g].summary}</Body>
                <Text style={{ fontSize: 13, color: c.text }}>Main lifts: {describe(g, 'main')}</Text>
                <Text style={{ fontSize: 13, color: c.text }}>Accessories: {describe(g, 'accessory')}</Text>
              </Pressable>
            );
          })}
        </>
      ) : null}

      {step === 1 ? (
        <>
          <Title>Setup</Title>
          <Card>
            <Field label="Program name" value={name} onChangeText={(t) => { setName(t); setNameEdited(true); }} />
          </Card>
          <Card>
            <Stepper label="Training days per week" value={days.length} min={1} max={6} onChange={setDayCount} />
            <Stepper label="Session length" value={minutes} min={30} max={150} step={15} onChange={setMinutes} format={(v) => `${v} min`} />
            <Body muted>The auto-build fits each session in this time, counting warm-ups, sets and rest.</Body>
          </Card>
          <Card>
            <Heading>Where will you train?</Heading>
            <Body muted>
              The exercise library shows what this location has, and weights are rounded to its plates and dumbbells. You can train somewhere else on any day and swap exercises then.
            </Body>
            <ChipRow>
              <Chip label="Anywhere" selected={!location} onPress={() => setLocationId(undefined)} />
              {data.locations.map((l) => (
                <Chip key={l.id} label={l.name} selected={location?.id === l.id} onPress={() => setLocationId(l.id)} />
              ))}
              <Chip label="+ New location" onPress={() => router.push({ pathname: '/location/[id]', params: { id: 'new' } })} />
            </ChipRow>
          </Card>
          <Card>
            <Heading>Weeks before a deload</Heading>
            <Body muted>
              Each block builds effort week by week, then a lighter deload week (half the sets, about 4 reps short of failure) lets fatigue clear.
            </Body>
            <ChipRow>
              {[4, 5, 6].map((w) => (
                <Chip key={w} label={`${w} weeks`} selected={blockWeeks === w} onPress={() => setBlockWeeks(w)} />
              ))}
            </ChipRow>
          </Card>
        </>
      ) : null}

      {step === 2 && goal ? renderFocus(goal) : null}

      {step === DAYS_STEP ? (
        <>
          <Title>Plan your days</Title>
          <Body muted>Main lifts get the goal’s heavier main-lift sets. Accessories get the accessory sets. Change anything you like.</Body>
          {buildNotes.map((n, i) => <Notice key={i}>{n}</Notice>)}
          {days.map((d, di) => (
            <Card key={di}>
              <Field label={`Day ${di + 1} name`} value={d.name} onChangeText={(t) => updateDay(di, (x) => ({ ...x, name: t }))} />
              {d.slots.length > 0 ? (
                <Text style={{ fontSize: 13, color: dayMinutes(d) > minutes ? c.warning : c.textMuted }}>
                  About {dayMinutes(d)} min{dayMinutes(d) > minutes ? `, over your ${minutes}-minute limit` : ''}
                </Text>
              ) : null}
              {d.slots.map((s, si) => (
                <View key={s.key} style={{ gap: space.xs, paddingVertical: space.xs, borderTopWidth: 1, borderTopColor: c.border }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: c.text, flex: 1 }}>{si + 1}. {liftName(s.liftId)}</Text>
                    <Chip label="↑" onPress={() => moveSlot(di, si, si - 1)} />
                    <Chip label="↓" onPress={() => moveSlot(di, si, si + 1)} />
                    <Chip label="✕" onPress={() => updateDay(di, (x) => ({ ...x, slots: x.slots.filter((y) => y.key !== s.key) }))} />
                  </Row>
                  {slotNote(liftById(s.liftId))}
                  <ChipRow>
                    {(['main', 'accessory'] as Role[]).map((r) => (
                      <Chip key={r} label={r === 'main' ? 'Main lift' : 'Accessory'} selected={s.role === r}
                        onPress={() => updateDay(di, (x) => ({ ...x, slots: x.slots.map((y) => (y.key === s.key ? { ...y, role: r } : y)) }))} />
                    ))}
                  </ChipRow>
                </View>
              ))}
              <Button label="+ Add exercise from library" kind="secondary" onPress={() => setPickerFor(di)} />
            </Card>
          ))}
        </>
      ) : null}

      <ExercisePicker
        visible={pickerFor !== null}
        lifts={allLifts}
        location={location}
        onPick={(lift, isNew) => {
          if (pickerFor === 'main') addMain(lift, isNew);
          else if (pickerFor !== null) addSlot(pickerFor, lift, isNew);
        }}
        onClose={() => setPickerFor(null)}
      />

      {step === REVIEW_STEP && preview && goal ? (
        renderReview(preview)
      ) : null}

      <Row style={{ marginTop: space.sm }}>
        {step > 0 ? <View style={{ flex: 1 }}><Button label="Back" kind="secondary" onPress={() => setStep(step - 1)} /></View> : null}
        <View style={{ flex: 1 }}>
          {step < REVIEW_STEP ? <Button label="Next" onPress={next} /> : <Button label="Create program" onPress={create} />}
        </View>
      </Row>
    </Screen>
  );

  function renderFocus(g: Goal) {
    const suggestions = BIG_LIFTS
      .map((id) => LIBRARY_BY_ID.get(id))
      .filter((e): e is NonNullable<typeof e> => !!e && hasEquipment(e, location))
      .map((e) => resolveLibraryLift(allLifts, e))
      .filter((r) => !mainIds.includes(r.lift.id));
    const normal = weeklyTarget(g, 'chest', []);
    return (
      <>
        <Title>Build it around…</Title>
        <Body muted>
          Pick the lifts and muscles this block is about. The app builds a {splitName(days.length)} split for {days.length} day{days.length === 1 ? '' : 's'} a week{location ? ` with what ${location.name} has` : ''}, and you can change anything after.
        </Body>
        <Card>
          <Heading>Main lifts</Heading>
          <Body muted>
            Trained first in their sessions with the goal’s main-lift sets{g === 'hypertrophy' ? '' : ', twice a week when there are enough days'}. Strength gains are biggest for the lifts you do first.
          </Body>
          {mains.map((l) => (
            <Row key={l.id} style={{ justifyContent: 'space-between' }}>
              <Body>{l.name}</Body>
              <Chip label="✕" onPress={() => setMainIds(mainIds.filter((x) => x !== l.id))} />
            </Row>
          ))}
          <ChipRow>
            {suggestions.map(({ lift, isNew }) => <Chip key={lift.id} label={`+ ${lift.name}`} onPress={() => addMain(lift, isNew)} />)}
            <Chip label="+ Other lift" onPress={() => setPickerFor('main')} />
          </ChipRow>
        </Card>
        <Card>
          <Heading>Muscles to prioritize</Heading>
          <Body muted>
            {priority.length === 0
              ? `Optional, up to ${MAX_PRIORITY_MUSCLES}. With none, every muscle gets about ${normal} sets a week.`
              : `${priority.map((m) => MUSCLE_LABEL[m]).join(', ')}: about ${weeklyTarget(g, priority[0], priority)} sets a week, spread over several sessions. Everything else drops to about ${weeklyTarget(g, MUSCLES.find((m) => volumeKind(m, priority) === 'maintenance') ?? 'abs', priority)} sets a week, enough to keep your size and strength while recovery goes to your priorities.`}
          </Body>
          <ChipRow>
            {MUSCLES.map((m) => <Chip key={m} label={MUSCLE_LABEL[m]} selected={priority.includes(m)} onPress={() => togglePriority(m)} />)}
          </ChipRow>
        </Card>
        <Body muted>
          Don’t want to choose? Build my program picks every exercise for you{location ? ` from what ${location.name} has` : ''}, favoring exercises shown in studies to grow each muscle best.
        </Body>
        <Button label="Build my program" onPress={autoBuild} />
        <Button label="Choose exercises from the library" kind="secondary" onPress={() => setStep(DAYS_STEP)} />
      </>
    );
  }

  function slotNote(lift: Lift | undefined) {
    if (!lift) return null;
    const parts: string[] = [];
    if (isBodyweight(lift)) parts.push((lift.startLoad ?? 0) > 0 ? `Bodyweight + ${lift.startLoad} lb` : 'Bodyweight: reps first, then added weight');
    else parts.push(lift.oneRM > 0 ? `Max ${lift.oneRM} lb` : 'Max not set: you’ll pick the weight in your first workout');
    const missing = location && !hasEquipment(lift, location);
    return (
      <>
        <Text style={{ fontSize: 13, color: c.textMuted }}>{parts.join(' · ')}</Text>
        {missing ? <Text style={{ fontSize: 13, color: c.warning }}>Needs equipment {location.name} doesn’t have</Text> : null}
      </>
    );
  }

  function renderReview(p: NonNullable<typeof preview>) {
    const hasActive = !!data.activeProgramId;
    const usedIds = new Set(p.days.flatMap((d) => d.slots.map((s) => s.liftId)));
    const toCalibrate = allLifts.filter((l) => usedIds.has(l.id) && !isBodyweight(l) && l.oneRM <= 0);
    const warnings = checkProgram(p, allLifts);
    const volume = Object.entries(weeklySetsPerMuscle(p, allLifts)) as [Muscle, number][];
    const band = GOALS[p.goal].weeklySetBand;
    return (
      <>
        <Title>Review</Title>
        <Body muted>
          {GOALS[p.goal].title} · {p.days.length} days/week · about {Math.max(...days.map(dayMinutes))} min max · {p.blockWeeks} weeks, then a deload. Week 1 is set one rep easier than planned in case your maxes are out of date.
        </Body>
        {warnings.map((w, i) => <Notice key={i}>{w.message}</Notice>)}
        {toCalibrate.length > 0 ? (
          <Notice kind="info">
            No max yet for {toCalibrate.map((l) => l.name).join(', ')}. In your first workout, pick a weight you can do for the target reps with the target reps in reserve; the app sets the rest from there. Or enter a max on the Maxes tab first.
          </Notice>
        ) : null}
        <Card>
          <Heading>Weekly sets per muscle</Heading>
          {priority.length > 0
            ? <Body muted>Priorities aim for about {weeklyTarget(p.goal, priority[0], priority)} sets; the rest are at maintenance. Helper muscles count half.</Body>
            : band ? <Body muted>Target for growth: about {band[0]}-{band[1]} sets. Helper muscles count half.</Body> : null}
          {volume.sort((a, b) => b[1] - a[1]).map(([m, n]) => {
            const kind = volumeKind(m, priority);
            const ok = kind === 'maintenance' || (kind === 'priority' ? n >= weeklyTarget(p.goal, m, priority) - 3 : !band || (n >= band[0] && n <= band[1]));
            return (
              <Row key={m} style={{ justifyContent: 'space-between' }}>
                <Body>{MUSCLE_LABEL[m]}{kind === 'priority' ? ' · priority' : ''}</Body>
                <Body muted={ok}>{n} sets</Body>
              </Row>
            );
          })}
        </Card>
        {p.days.map((d, i) => (
          <Card key={i}>
            <Heading>{d.name} · week 1</Heading>
            <PlanPreview program={p} lifts={allLifts} dayIndex={i} />
          </Card>
        ))}
        {hasActive ? (
          <Card>
            <ChipRow>
              <Chip label="Make this my active program" selected={makeActive} onPress={() => setMakeActive(!makeActive)} />
            </ChipRow>
          </Card>
        ) : null}
      </>
    );
  }
}
