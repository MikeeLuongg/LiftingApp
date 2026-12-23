import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeSet, startWorkout, updateSet } from '../store/workout';
import { bestEstimate, nextSetLoad, settledLoad } from './autoregulate';
import { DEFAULT_LIMITS } from './locations';
import { createProgram } from './program';
import type { Lift, Location, PlannedGroup } from './types';

const plan: PlannedGroup = {
  slotId: 's', liftId: 'squat', groupIndex: 0, label: 'Working', sets: 4,
  load: 225, reps: 8, repMin: 6, repMax: 12, rir: 2, restSec: 120,
};
const set = (load: number, reps: number, rir: number) => ({ load, reps, rir });

test('on target, or within about a rep, keeps the weight', () => {
  assert.equal(nextSetLoad(plan, set(225, 8, 2), 0, 'barbell'), null);
  assert.equal(nextSetLoad(plan, set(225, 9, 2), 0, 'barbell'), null);
  assert.equal(nextSetLoad(plan, set(225, 7, 2), 0, 'barbell'), null);
});

test('a first set with reps to spare raises the next sets toward the target, at most 10%', () => {
  const a = nextSetLoad(plan, set(225, 10, 3), 0, 'barbell'); // 3 reps easier
  assert.ok(a && a.load > 225 && a.load <= 225 * 1.1, JSON.stringify(a));
  assert.equal(a?.offBy, 3);
  const huge = nextSetLoad(plan, set(225, 15, 4), 0, 'barbell');
  assert.equal(huge?.load, 245); // capped at +10% (247.5), rounded to 5 lb plates
});

test('a hard first set lowers the next sets', () => {
  const a = nextSetLoad(plan, set(225, 6, 0), 0, 'barbell'); // 4 reps harder
  assert.ok(a && a.load < 225 && a.load >= 225 * 0.9, JSON.stringify(a));
});

test('normal fatigue on later sets keeps the weight; more than normal lowers it', () => {
  assert.equal(nextSetLoad(plan, set(225, 8, 1), 1, 'barbell'), null); // set 2, one rep down
  assert.equal(nextSetLoad(plan, set(225, 7, 0), 2, 'barbell'), null); // set 3, three down: ~normal
  const tired = nextSetLoad(plan, set(225, 5, 0), 2, 'barbell'); // set 3, five down
  assert.ok(tired && tired.load < 225);
});

test('tapping Done with the planned reps on a later set never raises the weight', () => {
  for (let i = 1; i < 4; i++) assert.equal(nextSetLoad(plan, set(225, 8, 2), i, 'barbell'), null);
});

test('deload weeks only get lighter; bodyweight lifts are left alone; dumbbells round to their gaps', () => {
  const deload = { ...plan, deload: true, rir: 4 };
  assert.equal(nextSetLoad(deload, set(225, 12, 4), 0, 'barbell'), null);
  assert.ok((nextSetLoad(deload, set(225, 6, 1), 0, 'barbell')?.load ?? 999) < 225);
  assert.equal(nextSetLoad(plan, set(0, 15, 4), 0, 'bodyweight'), null);
  const home: Location = { id: 'h', name: 'Home', equipment: ['dumbbells'], limits: { ...DEFAULT_LIMITS, dumbbellStep: 10, dumbbellMax: 50 } };
  // The next dumbbell (50 lb) is a 25% jump, but it lands closer to 8 reps at RIR 2 than staying at 40.
  assert.equal(nextSetLoad({ ...plan, load: 40 }, set(40, 14, 4), 0, 'dumbbell', home)?.load, 50);
  // Just 2 reps easier: a 25% jump would overshoot, so it stays.
  assert.equal(nextSetLoad({ ...plan, load: 40 }, set(40, 10, 2), 0, 'dumbbell', home), null);
  assert.equal(nextSetLoad({ ...plan, load: 100 }, set(100, 14, 4), 0, 'dumbbell', { ...home, limits: { ...home.limits, dumbbellMax: 150 } })?.load, 110);
});

test('settled weight and best estimate', () => {
  assert.equal(settledLoad([set(200, 8, 2), set(210, 8, 2), set(210, 7, 1), set(205, 6, 0)]), 210);
  assert.equal(settledLoad([set(200, 8, 2), set(210, 8, 2)]), 210);
  assert.equal(Math.round(bestEstimate([set(200, 8, 2), set(210, 6, 0)])), 267);
});

const squat: Lift = { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads'], secondary: [] };

test('during a workout: the rest of the group follows set 1, your own weights are kept', () => {
  const p = createProgram({ name: 'P', goal: 'hypertrophy', days: [{ name: 'A', slots: [{ liftId: 'squat', role: 'main' }] }] }, [squat]);
  let w = startWorkout(p, '2026-01-01T10:00:00Z', { lifts: [squat] });
  const planned = w.groups[0].plan;
  w = updateSet(w, 0, 0, { reps: planned.reps + 4, rir: 4 }); // much easier than planned
  w = updateSet(w, 0, 2, { load: planned.load }); // you fix set 3 yourself
  w = completeSet(w, 0, 0, [squat]);
  const loads = w.groups[0].sets.map((s) => s.load);
  assert.ok(loads[1] > planned.load, `set 2 went up: ${loads}`);
  assert.equal(loads[2], planned.load, 'your own weight stays');
  assert.match(w.groups[0].note ?? '', /easier than planned/);
});

test('during a workout: back-off sets follow how the top set went', () => {
  const p = createProgram({ name: 'P', goal: 'powerbuilding', days: [{ name: 'A', slots: [{ liftId: 'squat', role: 'main' }] }] }, [squat]);
  let w = startWorkout(p, '2026-01-01T10:00:00Z', { lifts: [squat] });
  const backoff = w.groups[1].sets[0].load;
  const top = w.groups[0].plan;
  w = updateSet(w, 0, 0, { reps: top.repMax, rir: 4 });
  w = completeSet(w, 0, 0, [squat]);
  assert.ok(w.groups[1].sets.every((s) => s.load > backoff), `back-off ${backoff} -> ${w.groups[1].sets[0].load}`);
  assert.match(w.groups[1].note ?? '', /top set/);
});
