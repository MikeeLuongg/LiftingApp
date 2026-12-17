import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStoredData } from '../store/reducer';
import { completeWorkout, startWorkout, todaysPlan, type ActiveWorkout } from '../store/workout';
import { EQUIPMENT_LABEL, LIBRARY, LIBRARY_BY_ID } from './library';
import { adaptPlan, DEFAULT_LIMITS, fitLoad, liftFromLibrary, substitutesFor } from './locations';
import { applySession, createProgram, planSession } from './program';
import type { Lift, LoggedGroup, Location, PlannedGroup } from './types';

const lib = (id: string, oneRM = 0, extra: Partial<Lift> = {}): Lift => {
  const e = LIBRARY_BY_ID.get(id);
  if (!e) throw new Error(id);
  return { ...liftFromLibrary(e, id), oneRM, ...extra };
};

const gym: Location = {
  id: 'gym', name: 'Gym', limits: DEFAULT_LIMITS,
  equipment: Object.keys(EQUIPMENT_LABEL) as Location['equipment'],
};
const home: Location = {
  id: 'home', name: 'Home', equipment: ['dumbbells', 'adjustableBench', 'flatBench', 'pullUpBar'],
  limits: { ...DEFAULT_LIMITS, dumbbellMax: 50 },
};
const hotel: Location = { id: 'hotel', name: 'Hotel', equipment: [], limits: DEFAULT_LIMITS };

function logAll(plan: PlannedGroup[], reps: number, rir: number, load?: number): LoggedGroup[] {
  return plan.map((g) => ({
    slotId: g.slotId, groupIndex: g.groupIndex,
    sets: Array.from({ length: g.sets }, () => ({ load: load ?? g.load, reps, rir })),
  }));
}

test('library: unique ids and names, known equipment, every pattern has a swap', () => {
  assert.equal(new Set(LIBRARY.map((e) => e.id)).size, LIBRARY.length);
  assert.equal(new Set(LIBRARY.map((e) => e.name.toLowerCase())).size, LIBRARY.length);
  assert.ok(LIBRARY.length >= 70);
  for (const e of LIBRARY) {
    for (const q of e.equipment) assert.ok(q in EQUIPMENT_LABEL, `${e.id}: ${q}`);
    assert.ok(e.primary.length > 0, e.id);
    assert.ok(LIBRARY.filter((x) => x.pattern === e.pattern).length >= 2, `${e.pattern} has no alternative`);
  }
});

test('fitLoad rounds to the location step and caps at the heaviest dumbbell', () => {
  assert.deepEqual(fitLoad(93, 'barbell', { ...gym, limits: { ...DEFAULT_LIMITS, plateStep: 2.5 } }), { load: 92.5, capped: false });
  assert.deepEqual(fitLoad(93, 'stack', gym), { load: 90, capped: false });
  assert.deepEqual(fitLoad(70, 'dumbbell', home), { load: 50, capped: true });
  assert.deepEqual(fitLoad(10, 'bodyweight', hotel), { load: 0, capped: true });
});

test('a heavy dumbbell plan at home uses the 50s for more reps and keeps the regular weight', () => {
  const press = lib('db-bench', 180);
  const p = createProgram({ name: 'P', goal: 'hypertrophy', days: [{ name: 'A', slots: [{ liftId: press.id, role: 'main' }] }] }, [press], gym);
  const regular = p.days[0].slots[0].groups[0].load;
  assert.ok(regular > 50);
  const plan = adaptPlan(planSession(p), p, [press], home);
  assert.equal(plan[0].load, 50);
  assert.ok(plan[0].keepLoad);
  assert.ok(plan[0].reps > planSession(p)[0].reps);
  const logged = logAll(plan, plan[0].reps, 2).map((g) => ({ ...g, keepLoad: true }));
  const { program, adjustments } = applySession(p, [press], logged, home);
  assert.equal(program.days[0].slots[0].groups[0].load, regular);
  assert.equal(adjustments[0].outcome, 'hold');
});

test('unknown max: the first workout calibrates the weight and the estimated max', () => {
  const rdl = lib('romanian-deadlift', 0);
  const p = createProgram({
    name: 'P', goal: 'hypertrophy',
    days: [{ name: 'A', slots: [{ liftId: rdl.id, role: 'accessory' }] }, { name: 'B', slots: [{ liftId: rdl.id, role: 'accessory' }] }],
  }, [rdl]);
  const plan = adaptPlan(planSession(p), p, [rdl]);
  assert.equal(plan[0].load, 0);
  assert.ok(plan[0].calibrate);
  const { program } = applySession(p, [rdl], logAll(plan, 10, 2, 185));
  assert.ok(program.e1rm[rdl.id] > 185);
  assert.ok(program.days[1].slots[0].groups[0].load > 0, 'day B got a weight from the calibration');
  assert.ok(program.days[0].slots[0].groups[0].load >= 185);
});

test('bodyweight: reps first, then add weight; no weights at the location means more reps', () => {
  const pull = lib('pull-up');
  const p = createProgram({ name: 'P', goal: 'hypertrophy', days: [{ name: 'A', slots: [{ liftId: pull.id, role: 'accessory' }] }] }, [pull]);
  const plan = planSession(p);
  assert.equal(plan[0].load, 0);
  assert.ok(!adaptPlan(plan, p, [pull])[0].calibrate);

  const up = applySession(p, [pull], logAll(plan, plan[0].repMax, 2), home);
  assert.equal(up.adjustments[0].outcome, 'increase');
  assert.equal(up.program.days[0].slots[0].groups[0].load, 5);
  assert.equal(up.program.e1rm[pull.id], undefined);

  const capped = applySession(p, [pull], logAll(plan, plan[0].repMax, 2), hotel);
  assert.equal(capped.adjustments[0].outcome, 'hold');
  assert.ok(capped.adjustments[0].newTargetReps > plan[0].repMax);

  const hard = applySession(p, [pull], logAll(plan, plan[0].repMin - 2, 0), home);
  assert.equal(hard.adjustments[0].outcome, 'hold');
  assert.equal(hard.program.days[0].slots[0].groups[0].load, 0);
});

test('swaps: same movement, available equipment, your own lifts first', () => {
  const squat = lib('back-squat', 315);
  const goblet = lib('goblet-squat', 0);
  const subs = substitutesFor(squat, home, [squat, goblet]);
  assert.ok(subs.length > 0);
  assert.equal(subs[0].id, 'goblet-squat');
  for (const s of subs) assert.ok(s.equipment.every((q) => home.equipment.includes(q)), s.id);
  assert.ok(substitutesFor(squat, hotel, [squat]).every((s) => s.equipment.length === 0));
});

test('a swapped exercise is logged but leaves the program exercise unchanged', () => {
  const squat = lib('back-squat', 315);
  const split = lib('bulgarian-split-squat', 0);
  const p = createProgram({ name: 'P', goal: 'strength', days: [{ name: 'A', slots: [{ liftId: squat.id, role: 'main' }] }] }, [squat]);
  const slotId = p.days[0].slots[0].id;
  const lifts = [squat, split];
  const planned = todaysPlan(p, { lifts, location: home, swaps: { [slotId]: split } });
  assert.equal(planned[0].liftId, split.id);
  assert.ok(planned[0].calibrate);
  const w0 = startWorkout(p, '2026-01-01T10:00:00Z', { lifts, location: home, swaps: { [slotId]: split } });
  const w: ActiveWorkout = { ...w0, groups: w0.groups.map((g) => ({ ...g, sets: g.sets.map((s) => ({ ...s, load: 40, reps: 8, rir: 2, done: true })) })) };
  const res = completeWorkout([p], lifts, w, 's1', '2026-01-01T11:00:00Z', home);
  assert.ok(res);
  assert.deepEqual(res.program.days[0].slots[0].groups, p.days[0].slots[0].groups);
  assert.equal(res.session.groups[0].liftName, 'Bulgarian Split Squat');
  assert.ok(res.session.adjustments.some((a) => a.reason.includes('Swapped in for Back Squat')));
  assert.ok((res.lifts.find((l) => l.id === split.id)?.oneRM ?? 0) > 40, 'unknown max set from the workout');
  assert.equal(res.program.nextDayIndex, 0);
  assert.equal(res.program.week, 2);

  const skipped = todaysPlan(p, { lifts, swaps: { [slotId]: 'skip' } });
  assert.equal(skipped.length, 0);
});

test('version 1 saves get equipment from the library and an empty location list', () => {
  const raw = JSON.stringify({
    lifts: [
      { id: 'a', name: 'Incline Dumbbell Press', oneRM: 80, region: 'upper', primary: ['chest'], secondary: [] },
      { id: 'b', name: 'My Weird Lift', oneRM: 100, region: 'upper', primary: ['chest'], secondary: [] },
    ],
    programs: [],
  });
  const d = parseStoredData(raw);
  assert.ok(d);
  assert.deepEqual(d.locations, []);
  assert.equal(d.lifts[0].loading, 'dumbbell');
  assert.equal(d.lifts[0].libraryId, 'incline-db-press');
  assert.equal(d.lifts[1].loading, undefined);
});
