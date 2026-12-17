import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProgram } from '../engine/program';
import type { Lift } from '../engine/types';
import { EMPTY_DATA, parseStoredData, reducer, type AppData } from './reducer';
import { completeWorkout, countSets, startWorkout } from './workout';

const squat: Lift = { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads'], secondary: [] };
const bench: Lift = { id: 'bench', name: 'Bench Press', oneRM: 255, region: 'upper', primary: ['chest'], secondary: [] };

function setup(): AppData {
  let s = reducer(EMPTY_DATA, { type: 'saveLift', lift: squat });
  s = reducer(s, { type: 'saveLift', lift: bench });
  const program = createProgram({
    name: 'P', goal: 'strength',
    days: [
      { name: 'Day 1', slots: [{ liftId: 'squat', role: 'main' }, { liftId: 'bench', role: 'main' }] },
      { name: 'Day 2', slots: [{ liftId: 'bench', role: 'main' }] },
    ],
  }, s.lifts);
  s = reducer(s, { type: 'addProgram', program, makeActive: true });
  return reducer(s, { type: 'startWorkout', workout: startWorkout(program, '2026-12-17T10:00:00Z') });
}

test('starting a workout pre-fills every set with the plan', () => {
  const s = setup();
  const w = s.activeWorkout!;
  assert.equal(w.groups.length, 2);
  assert.deepEqual(w.groups[0].sets[0], { load: 255, reps: 3, rir: 3, done: false });
  assert.deepEqual(countSets(w), { done: 0, total: 8 });
});

test('a weight change carries forward to later unfinished sets only', () => {
  let s = setup();
  s = reducer(s, { type: 'updateSet', groupIndex: 0, setIndex: 0, patch: { done: true } });
  s = reducer(s, { type: 'updateSet', groupIndex: 0, setIndex: 1, patch: { load: 245 } });
  const loads = s.activeWorkout!.groups[0].sets.map((x) => x.load);
  assert.deepEqual(loads, [255, 245, 245, 245]);
});

test('finishing applies adjustments, saves the session and advances the program', () => {
  let s = setup();
  // Squat: hit 6, 6, 5, 5 at RIR 3 -> increase. Bench: log only 2 of 4 sets in range -> hold.
  [6, 6, 5, 5].forEach((reps, i) => {
    s = reducer(s, { type: 'updateSet', groupIndex: 0, setIndex: i, patch: { reps, rir: 3, done: true } });
  });
  [4, 4].forEach((reps, i) => {
    s = reducer(s, { type: 'updateSet', groupIndex: 1, setIndex: i, patch: { reps, rir: 3, done: true } });
  });
  const r = completeWorkout(s.programs, s.lifts, s.activeWorkout!, 'sess1', '2026-12-17T11:00:00Z')!;
  assert.ok(r);
  assert.equal(r.session.groups[1].sets.length, 2); // unfinished sets skipped
  assert.equal(r.session.adjustments[0].outcome, 'increase');
  assert.equal(r.session.adjustments[0].liftName, 'Back Squat');
  assert.equal(r.session.adjustments[0].newLoad, 270); // 6 reps at RIR 3 vs 3 planned: +10, nudged +5
  assert.equal(r.session.adjustments[1].outcome, 'hold');
  s = reducer(s, { type: 'finishWorkout', ...r });
  assert.equal(s.activeWorkout, null);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.programs[0].nextDayIndex, 1);
  assert.equal(s.programs[0].days[0].slots[0].groups[0].load, 270);
});

test('finishing with nothing logged is refused', () => {
  const s = setup();
  assert.equal(completeWorkout(s.programs, s.lifts, s.activeWorkout!, 'x', 'now'), null);
});

test('skip day and deload are blocked while that program has a workout in progress', () => {
  let s = setup();
  const id = s.programs[0].id;
  assert.equal(reducer(s, { type: 'skipDay', programId: id }), s);
  s = reducer(s, { type: 'discardWorkout' });
  s = reducer(s, { type: 'skipDay', programId: id });
  assert.equal(s.programs[0].nextDayIndex, 1);
});

test('rest timer state is stored on the workout and cleared', () => {
  let s = setup();
  s = reducer(s, { type: 'setRest', endsAt: 1000, durationSec: 180 });
  assert.deepEqual(s.activeWorkout!.rest, { endsAt: 1000, durationSec: 180 });
  s = reducer(s, { type: 'clearRest' });
  assert.equal(s.activeWorkout!.rest, null);
});

test('older saves without sessions or a workout still load', () => {
  const old = JSON.stringify({ version: 1, lifts: [squat], programs: [], activeProgramId: null });
  const d = parseStoredData(old)!;
  assert.deepEqual(d.sessions, []);
  assert.equal(d.activeWorkout, null);
});

test('deleting a program discards its workout in progress', () => {
  let s = setup();
  s = reducer(s, { type: 'deleteProgram', programId: s.programs[0].id });
  assert.equal(s.activeWorkout, null);
});

test('deleting a session removes it from history only', () => {
  let s = setup();
  s = reducer(s, { type: 'updateSet', groupIndex: 0, setIndex: 0, patch: { reps: 6, done: true } });
  const r = completeWorkout(s.programs, s.lifts, s.activeWorkout!, 'sess1', '2026-12-17T11:00:00Z')!;
  s = reducer(s, { type: 'finishWorkout', ...r });
  const programBefore = s.programs[0];
  s = reducer(s, { type: 'deleteSession', sessionId: 'sess1' });
  assert.equal(s.sessions.length, 0);
  assert.equal(s.programs[0], programBefore);
});
