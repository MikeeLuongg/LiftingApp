// Runs sample maxes through 8 weeks of each goal with a simulated lifter,
// so the numbers can be sanity-checked before any screens exist.
// Usage: npm run simulate   (writes docs/simulation.md)
import { writeFileSync, mkdirSync } from 'node:fs';
import { GOALS } from '../src/engine/goals';
import { applySession, createProgram, planSession } from '../src/engine/program';
import type { Goal, Lift, LoggedGroup } from '../src/engine/types';

const lifts: Lift[] = [
  { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'bench', name: 'Bench Press', oneRM: 255, region: 'upper', primary: ['chest'], secondary: ['triceps', 'frontDelts'] },
  { id: 'deadlift', name: 'Deadlift', oneRM: 315, region: 'lower', primary: ['hamstrings', 'glutes'], secondary: ['quads', 'upperBack'] },
];

/** Simulated lifter: true max grows 0.4%/week; each extra set costs ~0.5 reps of fatigue. */
function simulateSet(true1RM: number, load: number, setIndex: number, repMax: number, repMin: number, targetRir: number) {
  // Reps to failure per the same Epley relationship the app uses, minus set-to-set fatigue.
  const toFailure = Math.max(0, 30 * (true1RM / load - 1)) - 0.5 * setIndex;
  let reps = Math.min(repMax, Math.floor(toFailure - targetRir));
  if (reps < repMin) reps = Math.min(repMin, Math.floor(toFailure)); // grind it out
  reps = Math.max(reps, 0);
  const rir = Math.max(0, Math.round(toFailure - reps));
  return { reps, rir, load };
}

let md = '# 8-week simulation\n\nYour maxes: squat 315 lb, bench 255 lb, deadlift 315 lb. The simulated lifter gets 0.4% stronger per week. It logs the planned weight for every set, so the mid-workout adjustments are not shown here; this checks the between-session rules.\n' +
  'Each row is one main lift for that week: weight × target reps @ target RIR, then what the lifter did and what the app changed.\n';

for (const goal of Object.keys(GOALS) as Goal[]) {
  let p = createProgram({
    name: goal, goal,
    days: [
      { name: 'Day A', slots: [{ liftId: 'squat', role: 'main' }, { liftId: 'bench', role: 'main' }] },
      { name: 'Day B', slots: [{ liftId: 'deadlift', role: 'main' }, { liftId: 'bench', role: 'main' }] },
    ],
  }, lifts);
  const truth: Record<string, number> = Object.fromEntries(lifts.map((l) => [l.id, l.oneRM]));

  md += `\n## ${GOALS[goal].title}\n\n| Wk | Lift | Group | Planned | Did (reps @ RIR) | Result |\n|---|---|---|---|---|---|\n`;
  for (let w = 1; w <= 8; w++) {
    for (let d = 0; d < p.days.length; d++) {
      const label = p.isDeloadWeek ? `${w} (deload)` : `${w} (blk ${p.block} wk ${p.week})`;
      const plan = planSession(p);
      const logged: LoggedGroup[] = plan.map((g) => ({
        slotId: g.slotId, groupIndex: g.groupIndex,
        sets: Array.from({ length: g.sets }, (_, i) =>
          simulateSet(truth[g.liftId], g.load, i, g.repMax, g.repMin, g.rir)),
      }));
      const { program, adjustments } = applySession(p, lifts, logged);
      {
        plan.forEach((g, i) => {
          if (d === 1 && g.liftId === 'bench') return; // bench already shown from Day A
          const did = logged[i].sets.map((s) => `${s.reps}@${s.rir}`).join(', ');
          const a = adjustments.find((x) => x.slotId === g.slotId && x.groupIndex === g.groupIndex);
          const res = a ? `${a.outcome} → ${a.newLoad} × ${a.newTargetReps}` : 'deload (no change)';
          md += `| ${label} | ${g.liftId} | ${g.label} | ${g.sets}×${g.load}×${g.reps} @${g.rir} | ${did} | ${res} |\n`;
        });
      }
      p = program;
    }
    for (const id of Object.keys(truth)) truth[id] *= 1.004;
  }
  md += '\nAfter 8 weeks: ' + lifts.map((l) => `${l.id} estimated ${p.e1rm[l.id]} (true ${Math.round(truth[l.id])})`).join(', ') + '.\n';
}

mkdirSync('docs', { recursive: true });
writeFileSync('docs/simulation.md', md);
console.log(md);
