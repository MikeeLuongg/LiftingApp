import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadFor, round5 } from '../engine/math';
import { createProgram } from '../engine/program';
import type { Lift } from '../engine/types';
import { addExercise, addSet, completeFreestyle, DEFAULT_SPEC, startFreestyle } from './freestyle';
import { EMPTY_DATA, reducer, type AppData } from './reducer';
import { estimatedMaxHistory, personalRecords } from './stats';
import { startWorkout } from './workout';

const squat: Lift = { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads'], secondary: [] };
const curl: Lift = { id: 'curl', name: 'Biceps Curl', oneRM: 0, region: 'upper', primary: ['biceps'], secondary: [], loading: 'dumbbell' };
const now = '2026-12-23T10:00:00Z';

function withProgram(): AppData {
  let s = reducer(EMPTY_DATA, { type: 'saveLift', lift: squat });
  s = reducer(s, { type: 'saveLift', lift: curl });
  const program = createProgram({ name: 'P', goal: 'strength', days: [{ name: 'Legs', slots: [{ liftId: 'squat', role: 'main' }] }] }, s.lifts);
  return reducer(s, { type: 'addProgram', program, makeActive: true });
}

test('blank one-off workout: suggested weight from your max, or pick it yourself', () => {
  let w = startFreestyle(now, { name: 'Test', lifts: [squat, curl] });
  assert.equal(w.groups.length, 0);
  assert.ok(w.freestyle);
  w = addExercise(w, squat, DEFAULT_SPEC, 315);
  assert.equal(w.groups[0].plan.load, round5(loadFor(315, 8, 2)));
  assert.equal(w.groups[0].sets.length, 3);
  w = addExercise(w, curl, DEFAULT_SPEC, 0);
  assert.equal(w.groups[1].plan.load, 0);
  assert.ok(w.groups[1].plan.calibrate);
  w = addSet(w, 0);
  assert.equal(w.groups[0].sets.length, 4);
  assert.equal(w.groups[0].plan.sets, 4);
});

test('copying a program day uses its current weights, with new ids', () => {
  const data = withProgram();
  const program = data.programs[0];
  const w = startFreestyle(now, { name: 'Legs again', lifts: data.lifts, from: { program, dayIndex: 0 } });
  const planned = startWorkout(program, now, { lifts: data.lifts }).groups[0].plan;
  assert.equal(w.groups[0].plan.load, planned.load);
  assert.notEqual(w.groups[0].plan.slotId, planned.slotId);
});

test('finishing a one-off: saved to history, unknown max filled, programs untouched', () => {
  let data = withProgram();
  const before = structuredClone(data.programs);
  data = reducer(data, { type: 'startWorkout', workout: startFreestyle(now, { name: 'Arms', lifts: data.lifts }) });
  data = reducer(data, { type: 'addExercise', lift: curl, isNew: false, spec: DEFAULT_SPEC });
  data = reducer(data, { type: 'updateSet', groupIndex: 0, setIndex: 0, patch: { load: 30, reps: 10, rir: 2 } });
  data = reducer(data, { type: 'completeSet', groupIndex: 0, setIndex: 0 });
  const r = completeFreestyle(data.lifts, data.activeWorkout!, 's1', now);
  assert.ok(r);
  data = reducer(data, { type: 'finishFreestyle', ...r });
  assert.equal(data.activeWorkout, null);
  assert.equal(data.sessions.length, 1);
  assert.ok(data.sessions[0].freestyle);
  assert.equal(data.sessions[0].groups.length, 1); // only exercises with sets done
  assert.deepEqual(data.programs, before);
  assert.equal(data.lifts.find((l) => l.id === 'curl')?.oneRM, round5(30 * (1 + 12 / 30)));
  assert.equal(data.lifts.find((l) => l.id === 'squat')?.oneRM, 315, 'a max you set stays');
  assert.equal(estimatedMaxHistory(data.sessions, 'curl').points.length, 0, 'the program max chart is unaffected');
  assert.equal(personalRecords(data.sessions)[0].heaviest?.load, 30);
});

test('exercises can only be added to one-off workouts', () => {
  let data = withProgram();
  data = reducer(data, { type: 'startWorkout', workout: startWorkout(data.programs[0], now, { lifts: data.lifts }) });
  const n = data.activeWorkout!.groups.length;
  data = reducer(data, { type: 'addExercise', lift: curl, isNew: false, spec: DEFAULT_SPEC });
  assert.equal(data.activeWorkout!.groups.length, n);
});
