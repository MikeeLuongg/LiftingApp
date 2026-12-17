// Program wizard: Goal -> Setup -> Days -> Review.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GOALS } from '../../engine/goals';
import { suggestedRole } from '../../engine/presets';
import { checkProgram, createProgram, makeId, weeklySetsPerMuscle } from '../../engine/program';
import type { Goal, Muscle, Role } from '../../engine/types';
import { useStore } from '../../store/StoreProvider';
import {
  Body, Button, Card, Chip, ChipRow, Field, Heading, Notice, notify, Row, Screen, Stepper, Title,
} from '../../ui/components';
import { formatRest, MUSCLE_LABEL } from '../../ui/labels';
import { PlanPreview } from '../../ui/PlanPreview';
import { radius, space, useColors } from '../../ui/theme';

interface DraftSlot { key: string; liftId: string; role: Role }
interface DraftDay { name: string; slots: DraftSlot[] }

const STEPS = ['Goal', 'Setup', 'Days', 'Review'];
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
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  const [makeActive, setMakeActive] = useState(true);

  const liftName = (id: string) => data.lifts.find((l) => l.id === id)?.name ?? '?';
  const lifts = [...data.lifts].sort((a, b) => a.name.localeCompare(b.name));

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

  function addSlot(dayIdx: number, liftId: string) {
    updateDay(dayIdx, (d) => ({
      ...d, slots: [...d.slots, { key: makeId('draft'), liftId, role: suggestedRole(liftName(liftId), d.slots.length === 0) }],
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
    return createProgram({
      name: name.trim() || GOALS[goal].title, goal, blockWeeks,
      days: days.map((d) => ({ name: d.name.trim() || 'Day', slots: d.slots.map(({ liftId, role }) => ({ liftId, role })) })),
    }, data.lifts);
  }, [goal, name, blockWeeks, days, data.lifts]);

  function next() {
    if (step === 0 && !goal) return notify('Pick a goal', 'Choose what this program should focus on.');
    if (step === 1 && !name.trim()) return notify('Name your program', 'Give the program a name.');
    if (step === 2) {
      const empty = days.findIndex((d) => d.slots.length === 0);
      if (empty >= 0) return notify('Add exercises', `${days[empty].name || `Day ${empty + 1}`} has no exercises yet.`);
    }
    setStep(step + 1);
  }

  function create() {
    if (!preview) return;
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

      {step === 2 ? (
        <>
          <Title>Plan your days</Title>
          <Body muted>Main lifts get the goal’s heavier main-lift sets. Accessories get the accessory sets.</Body>
          {lifts.length === 0 ? (
            <Notice>You haven’t added any lifts yet. Add them on the Maxes tab first.</Notice>
          ) : null}
          {days.map((d, di) => (
            <Card key={di}>
              <Field label={`Day ${di + 1} name`} value={d.name} onChangeText={(t) => updateDay(di, (x) => ({ ...x, name: t }))} />
              {d.slots.map((s, si) => (
                <View key={s.key} style={{ gap: space.xs, paddingVertical: space.xs, borderTopWidth: 1, borderTopColor: c.border }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: c.text, flex: 1 }}>{si + 1}. {liftName(s.liftId)}</Text>
                    <Chip label="↑" onPress={() => moveSlot(di, si, si - 1)} />
                    <Chip label="↓" onPress={() => moveSlot(di, si, si + 1)} />
                    <Chip label="✕" onPress={() => updateDay(di, (x) => ({ ...x, slots: x.slots.filter((y) => y.key !== s.key) }))} />
                  </Row>
                  <ChipRow>
                    {(['main', 'accessory'] as Role[]).map((r) => (
                      <Chip key={r} label={r === 'main' ? 'Main lift' : 'Accessory'} selected={s.role === r}
                        onPress={() => updateDay(di, (x) => ({ ...x, slots: x.slots.map((y) => (y.key === s.key ? { ...y, role: r } : y)) }))} />
                    ))}
                  </ChipRow>
                </View>
              ))}
              {pickerFor === di ? (
                <View style={{ gap: space.sm }}>
                  <Body muted>Pick a lift:</Body>
                  <ChipRow>
                    {lifts.map((l) => <Chip key={l.id} label={l.name} onPress={() => addSlot(di, l.id)} />)}
                  </ChipRow>
                  <Button label="Cancel" kind="secondary" onPress={() => setPickerFor(null)} />
                </View>
              ) : (
                <Button label="+ Add exercise" kind="secondary" disabled={lifts.length === 0} onPress={() => setPickerFor(di)} />
              )}
            </Card>
          ))}
        </>
      ) : null}

      {step === 3 && preview && goal ? (
        renderReview(preview)
      ) : null}

      <Row style={{ marginTop: space.sm }}>
        {step > 0 ? <View style={{ flex: 1 }}><Button label="Back" kind="secondary" onPress={() => setStep(step - 1)} /></View> : null}
        <View style={{ flex: 1 }}>
          {step < 3 ? <Button label="Next" onPress={next} /> : <Button label="Create program" onPress={create} />}
        </View>
      </Row>
    </Screen>
  );

  function renderReview(p: NonNullable<typeof preview>) {
    const hasActive = !!data.activeProgramId;
    const warnings = checkProgram(p, data.lifts);
    const volume = Object.entries(weeklySetsPerMuscle(p, data.lifts)) as [Muscle, number][];
    const band = GOALS[p.goal].weeklySetBand;
    return (
      <>
        <Title>Review</Title>
        <Body muted>
          {GOALS[p.goal].title} · {p.days.length} days/week · {p.blockWeeks} weeks, then a deload. Week 1 is set one rep easier than planned in case your maxes are out of date.
        </Body>
        {warnings.map((w, i) => <Notice key={i}>{w.message}</Notice>)}
        <Card>
          <Heading>Weekly sets per muscle</Heading>
          {band ? <Body muted>Target for growth: about {band[0]}-{band[1]} sets. Helper muscles count half.</Body> : null}
          {volume.sort((a, b) => b[1] - a[1]).map(([m, n]) => (
            <Row key={m} style={{ justifyContent: 'space-between' }}>
              <Body>{MUSCLE_LABEL[m]}</Body>
              <Body muted={!band || (n >= band[0] && n <= band[1])}>{n} sets</Body>
            </Row>
          ))}
        </Card>
        {p.days.map((d, i) => (
          <Card key={i}>
            <Heading>{d.name} · week 1</Heading>
            <PlanPreview program={p} lifts={data.lifts} dayIndex={i} />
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
