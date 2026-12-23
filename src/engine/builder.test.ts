import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStoredData } from '../store/reducer';
import {
  buildProgram, estimateDayMinutes, MAX_SETS_PER_MUSCLE_PER_SESSION, weeklyTarget, type BuildInput,
} from './builder';
import { EQUIPMENT_LABEL, LIBRARY_BY_ID } from './library';
import { DEFAULT_LIMITS, hasEquipment, liftFromLibrary } from './locations';
import { checkProgram, createProgram, weeklySetsPerMuscle } from './program';
import type { Lift, Location, Muscle } from './types';

const gym: Location = { id: 'g', name: 'Gym', equipment: Object.keys(EQUIPMENT_LABEL) as Location['equipment'], limits: DEFAULT_LIMITS };
const home: Location = {
  id: 'h', name: 'Home', equipment: ['dumbbells', 'adjustableBench', 'flatBench', 'pullUpBar'],
  limits: { ...DEFAULT_LIMITS, dumbbellMax: 50 },
};
const lib = (id: string, oneRM: number): Lift => ({ ...liftFromLibrary(LIBRARY_BY_ID.get(id)!, `lib_${id}`), oneRM });
const big3 = [lib('back-squat', 315), lib('bench-press', 255), lib('deadlift', 315)];

function make(input: Partial<BuildInput>) {
  const full: BuildInput = { goal: 'hypertrophy', days: 4, minutes: 75, mainLifts: big3, priority: [], location: gym, lifts: big3, ...input };
  const r = buildProgram(full);
  const lifts = [...full.lifts, ...r.newLifts];
  const program = createProgram({
    name: 'P', goal: full.goal, priorityMuscles: full.priority, sessionMinutes: full.minutes,
    days: r.days.map((d) => ({ name: d.name, slots: d.slots.map((s) => ({ liftId: s.lift.id, role: s.role })) })),
  }, lifts, full.location);
  return { r, program, lifts, input: full };
}

test('builder: main lifts go first, twice a week for strength', () => {
  const { r } = make({ goal: 'strength', days: 3 });
  for (const lift of big3) {
    const days = r.days.filter((d) => d.slots.some((s) => s.lift.id === lift.id));
    assert.equal(days.length, 2, lift.name);
    for (const d of days) {
      const i = d.slots.findIndex((s) => s.lift.id === lift.id);
      assert.ok(d.slots.slice(0, i).every((s) => s.role === 'main'), `${lift.name} comes after an accessory on ${d.name}`);
      assert.equal(d.slots[i].role, 'main');
    }
  }
});

test('builder: priority muscles get their target over several days, the rest maintenance', () => {
  const priority: Muscle[] = ['sideDelts', 'upperBack'];
  const { r, program, lifts } = make({ priority });
  const sets = weeklySetsPerMuscle(program, lifts);
  for (const m of priority) {
    assert.ok((sets[m] ?? 0) >= weeklyTarget('hypertrophy', m, priority) - 1.5, `${m}: ${sets[m]}`);
    const days = r.days.filter((d) => d.slots.some((s) => s.lift.primary.includes(m)));
    assert.ok(days.length >= 2, `${m} trained on ${days.length} day(s)`);
  }
  assert.ok((sets.calves ?? 0) < weeklyTarget('hypertrophy', 'calves', []), 'calves stay at maintenance');
  assert.ok((sets.calves ?? 0) > 0, 'calves still get some work');
  assert.deepEqual(checkProgram(program, lifts).filter((w) => w.kind === 'low-volume'), []);
});

test('builder: respects the session limit and the per-session cap, never leaves a day empty', () => {
  for (const days of [1, 2, 3, 4, 5, 6]) {
    const { program, r } = make({ days, minutes: 60, mainLifts: [], priority: ['chest', 'glutes'] });
    assert.equal(r.days.length, days);
    for (const d of program.days) {
      assert.ok(d.slots.length > 0, `${days} days: ${d.name} is empty`);
      assert.ok(estimateDayMinutes(d) <= 60, `${days} days: ${d.name} takes ${estimateDayMinutes(d)} min`);
    }
    for (const d of r.days) {
      const per: Partial<Record<Muscle, number>> = {};
      for (const s of d.slots) {
        for (const m of s.lift.primary) per[m] = (per[m] ?? 0) + 3;
        for (const m of s.lift.secondary) per[m] = (per[m] ?? 0) + 1.5;
      }
      for (const [m, n] of Object.entries(per)) assert.ok(n <= MAX_SETS_PER_MUSCLE_PER_SESSION, `${d.name} ${m} ${n}`);
    }
  }
});

test('builder: only uses what the location has, and says when time runs out', () => {
  const { r } = make({ location: home, mainLifts: [], lifts: [], priority: ['chest'] });
  for (const d of r.days) for (const s of d.slots) assert.ok(hasEquipment(s.lift, home), s.lift.name);
  const tight = make({ days: 1, minutes: 30, priority: ['chest', 'quads', 'lats'] });
  assert.ok(tight.r.notes.length > 0);
});

test('builder: reuses your lifts instead of making duplicates', () => {
  const curl = lib('biceps-curl', 40);
  const { r } = make({ priority: ['biceps'], lifts: [...big3, curl] });
  assert.ok(!r.newLifts.some((l) => l.libraryId === 'biceps-curl'));
  assert.ok(r.days.some((d) => d.slots.some((s) => s.lift.id === curl.id)));
});

test('version 2 saves: back and shoulders split into the new groups', () => {
  const raw = JSON.stringify({
    version: 2, programs: [], locations: [],
    lifts: [
      { id: 'b', name: 'Bench Press', oneRM: 255, region: 'upper', primary: ['chest'], secondary: ['triceps', 'shoulders'], libraryId: 'bench-press', loading: 'barbell' },
      { id: 'd', name: 'Deadlift', oneRM: 315, region: 'lower', primary: ['hamstrings', 'glutes', 'back'], secondary: ['quads'], libraryId: 'deadlift', loading: 'barbell' },
      { id: 'x', name: 'My Row', oneRM: 100, region: 'upper', primary: ['back'], secondary: ['shoulders'] },
      { id: 'l', name: 'Lateral Raise', oneRM: 30, region: 'upper', primary: ['shoulders'], secondary: [], libraryId: 'lateral-raise', loading: 'dumbbell' },
    ],
  });
  const d = parseStoredData(raw)!;
  const by = (id: string) => d.lifts.find((l) => l.id === id)!;
  assert.deepEqual(by('b').secondary, ['triceps', 'frontDelts']);
  assert.deepEqual(by('d').primary, ['hamstrings', 'glutes']);
  assert.ok(by('d').secondary.includes('upperBack'));
  assert.deepEqual(by('x').primary, ['lats', 'upperBack']);
  assert.deepEqual(by('x').secondary, ['frontDelts', 'sideDelts']);
  assert.deepEqual(by('l').primary, ['sideDelts']);
});

test('builder prefers research picks your location has', () => {
  const pick = (priority: Muscle[], location = gym) =>
    make({ priority, mainLifts: [], lifts: [], location }).r.days.flatMap((d) => d.slots.map((s) => s.lift.libraryId));
  const tri = pick(['triceps']);
  assert.ok(tri.includes('overhead-cable-extension') || tri.includes('db-overhead-extension'), tri.join(', '));
  const ham = pick(['hamstrings']);
  assert.ok(ham.includes('seated-leg-curl'), ham.join(', '));
  assert.ok(ham.indexOf('seated-leg-curl') < (ham.indexOf('leg-curl') === -1 ? Infinity : ham.indexOf('leg-curl')));
  const calves = make({ mainLifts: [], lifts: [] }).r.days.flatMap((d) => d.slots.map((s) => s.lift.libraryId));
  assert.ok(!calves.includes('seated-calf-raise') || calves.includes('calf-raise'), 'standing calf raises come before seated');
});

test('every research pick is a real library exercise that trains that muscle', async () => {
  const { EVIDENCE } = await import('./evidence');
  for (const [id, list] of Object.entries(EVIDENCE)) {
    const e = LIBRARY_BY_ID.get(id);
    assert.ok(e, id);
    for (const x of list) assert.ok(e.primary.includes(x.muscle), `${id} ${x.muscle}`);
  }
});
