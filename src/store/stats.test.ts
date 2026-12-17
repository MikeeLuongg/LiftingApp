import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Lift } from '../engine/types';
import { estimatedMaxHistory, niceTicks, outcomeCounts, personalRecords, setsLast7Days } from './stats';
import type { SessionRecord } from './workout';

const squat: Lift = { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads', 'glutes'], secondary: ['hamstrings'] };

function session(date: string, sets: [number, number, number][], over: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: date, programId: 'p', programName: 'P', goal: 'strength', date, startedAt: date, block: 1, week: 1,
    isDeload: false, dayIndex: 0, dayName: 'Day 1',
    groups: [{
      liftId: 'squat', liftName: 'Back Squat', label: 'Working',
      planned: { slotId: 's', liftId: 'squat', groupIndex: 0, label: 'Working', sets: 4, load: 255, reps: 3, repMin: 3, repMax: 6, rir: 3, restSec: 180 },
      sets: sets.map(([load, reps, rir]) => ({ load, reps, rir })),
    }],
    adjustments: [{ slotId: 's', groupIndex: 0, outcome: 'increase', oldLoad: 255, newLoad: 265, newTargetReps: 3, reason: '', liftName: 'Back Squat', label: 'Working' }],
    e1rmBefore: { squat: 315 }, e1rmAfter: { squat: 323 },
    ...over,
  };
}

test('estimated max history skips deloads and starts from the first session', () => {
  const h = estimatedMaxHistory([
    session('2026-12-01T10:00:00Z', [[255, 6, 3]]),
    session('2026-12-08T10:00:00Z', [[260, 3, 4]], { isDeload: true, e1rmBefore: { squat: 323 }, e1rmAfter: { squat: 323 } }),
    session('2026-12-15T10:00:00Z', [[265, 5, 2]], { e1rmBefore: { squat: 323 }, e1rmAfter: { squat: 328 } }),
  ], 'squat');
  assert.equal(h.start, 315);
  assert.deepEqual(h.points.map((p) => p.value), [323, 328]);
});

test('sets in the last 7 days count main muscles fully and helpers by half', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  const v = setsLast7Days([
    session('2026-12-16T10:00:00Z', [[255, 6, 3], [255, 6, 3], [255, 5, 3]]),
    session('2026-12-01T10:00:00Z', [[255, 6, 3]]), // older than 7 days
  ], [squat], now);
  assert.deepEqual(v, { quads: 3, glutes: 3, hamstrings: 1.5 });
});

test('personal records: heaviest set and best estimated max', () => {
  const r = personalRecords([
    session('2026-12-01T10:00:00Z', [[255, 6, 3], [275, 2, 1]]),
    session('2026-12-08T10:00:00Z', [[265, 5, 2], [0, 0, 0]]),
  ]);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].heaviest, { load: 275, reps: 2, date: '2026-12-01T10:00:00Z' });
  assert.equal(r[0].bestEstimate!.value, Math.round(255 * (1 + 9 / 30))); // 332 from 255 x 6 @ RIR 3
  assert.equal(r[0].sessions, 2);
});

test('outcome counts and nice ticks', () => {
  assert.deepEqual(outcomeCounts(session('d', [[255, 6, 3]])), { increase: 1, hold: 0, decrease: 0 });
  assert.deepEqual(niceTicks(312, 338), [310, 320, 330, 340]);
  assert.deepEqual(niceTicks(0, 18), [0, 10, 20]);
});
