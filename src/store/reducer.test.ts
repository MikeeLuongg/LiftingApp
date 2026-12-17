import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProgram } from '../engine/program';
import type { Lift } from '../engine/types';
import { EMPTY_DATA, parseStoredData, reducer, type AppData } from './reducer';

const squat: Lift = { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads'], secondary: [] };
const bench: Lift = { id: 'bench', name: 'Bench Press', oneRM: 255, region: 'upper', primary: ['chest'], secondary: [] };

function withProgram(): AppData {
  let s = reducer(EMPTY_DATA, { type: 'saveLift', lift: squat });
  s = reducer(s, { type: 'saveLift', lift: bench });
  const program = createProgram({ name: 'P', goal: 'strength', days: [{ name: 'A', slots: [{ liftId: 'squat', role: 'main' }] }] }, s.lifts);
  return reducer(s, { type: 'addProgram', program, makeActive: false });
}

test('saveLift adds a new lift, then updates it in place', () => {
  let s = reducer(EMPTY_DATA, { type: 'saveLift', lift: squat });
  s = reducer(s, { type: 'saveLift', lift: { ...squat, oneRM: 325 } });
  assert.equal(s.lifts.length, 1);
  assert.equal(s.lifts[0].oneRM, 325);
});

test('the first program becomes active automatically', () => {
  const s = withProgram();
  assert.equal(s.activeProgramId, s.programs[0].id);
});

test('a lift used by a program cannot be deleted; an unused one can', () => {
  let s = withProgram();
  s = reducer(s, { type: 'deleteLift', liftId: 'squat' });
  assert.ok(s.lifts.some((l) => l.id === 'squat'));
  s = reducer(s, { type: 'deleteLift', liftId: 'bench' });
  assert.ok(!s.lifts.some((l) => l.id === 'bench'));
});

test('deleting the active program activates another one, or none', () => {
  let s = withProgram();
  s = reducer(s, { type: 'deleteProgram', programId: s.programs[0].id });
  assert.equal(s.activeProgramId, null);
});

test('resyncProgram applies an updated max to the program', () => {
  let s = withProgram();
  s = reducer(s, { type: 'saveLift', lift: { ...squat, oneRM: 335 } });
  s = reducer(s, { type: 'resyncProgram', programId: s.programs[0].id });
  assert.equal(s.programs[0].e1rm.squat, 335);
});

test('parseStoredData rejects junk and accepts a valid save', () => {
  assert.equal(parseStoredData(null), null);
  assert.equal(parseStoredData('not json'), null);
  assert.equal(parseStoredData('{"lifts": 5}'), null);
  const s = withProgram();
  const parsed = parseStoredData(JSON.stringify(s));
  assert.deepEqual(parseStoredData(JSON.stringify(parsed)), parsed); // stable once migrated
  assert.deepEqual(parsed?.programs, s.programs);
  assert.equal(parsed?.lifts[0].libraryId, 'back-squat');
});
