// Builds ~6 weeks of realistic saved data (through the real engine) for screenshot checks.
// Usage: npx tsx e2e/seed.ts > /tmp/seed.json
import { createProgram } from '../src/engine/program';
import type { Lift } from '../src/engine/types';
import { EMPTY_DATA, reducer, type AppData } from '../src/store/reducer';
import { completeWorkout, startWorkout } from '../src/store/workout';

const lifts: Lift[] = [
  { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'bench', name: 'Bench Press', oneRM: 255, region: 'upper', primary: ['chest'], secondary: ['triceps', 'frontDelts'] },
  { id: 'deadlift', name: 'Deadlift', oneRM: 315, region: 'lower', primary: ['hamstrings', 'glutes'], secondary: ['quads', 'upperBack'] },
];
let s: AppData = EMPTY_DATA;
for (const lift of lifts) s = reducer(s, { type: 'saveLift', lift });
const program = createProgram({
  name: 'Strength · Nov 2026', goal: 'strength',
  days: [
    { name: 'Day 1', slots: [{ liftId: 'squat', role: 'main' }, { liftId: 'bench', role: 'main' }] },
    { name: 'Day 2', slots: [{ liftId: 'deadlift', role: 'main' }, { liftId: 'bench', role: 'main' }] },
  ],
}, s.lifts);
s = reducer(s, { type: 'addProgram', program, makeActive: true });

const truth: Record<string, number> = { squat: 315, bench: 255, deadlift: 315 };
const day0 = new Date('2026-11-06T17:00:00Z').getTime();
for (let n = 0; n < 12; n++) {
  const p = s.programs[0];
  const date = new Date(day0 + n * 3.5 * 864e5).toISOString();
  let w = startWorkout(p, date);
  w = { ...w, groups: w.groups.map((g) => ({
    ...g,
    sets: g.sets.map((set, i) => {
      const toFailure = Math.max(0, 30 * (truth[g.plan.liftId] / set.load - 1)) - 0.5 * i;
      let reps = Math.min(g.plan.repMax, Math.floor(toFailure - g.plan.rir));
      if (reps < g.plan.repMin) reps = Math.min(g.plan.repMin, Math.floor(toFailure));
      return { ...set, reps: Math.max(0, reps), rir: Math.max(0, Math.round(toFailure - reps)), done: true };
    }),
  })) };
  const r = completeWorkout(s.programs, s.lifts, w, `sess${n}`, date)!;
  s = reducer(s, { type: 'finishWorkout', ...r });
  for (const k of Object.keys(truth)) truth[k] *= 1.002;
}
process.stdout.write(JSON.stringify(s));
