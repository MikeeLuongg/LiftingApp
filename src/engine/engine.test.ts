import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estimate1RM, loadFor, rirForWeek, round5 } from './math';
import {
  applySession, checkProgram, createProgram, planSession, resyncWithMaxes, startDeloadNow,
  weeklySetsPerMuscle,
} from './program';
import type { Lift, LoggedGroup, PlannedGroup, Program } from './types';

const lifts: Lift[] = [
  { id: 'squat', name: 'Back Squat', oneRM: 315, region: 'lower', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'bench', name: 'Bench Press', oneRM: 225, region: 'upper', primary: ['chest'], secondary: ['triceps', 'frontDelts'] },
  { id: 'curl', name: 'Biceps Curl', oneRM: 80, region: 'upper', primary: ['biceps'], secondary: [] },
];

function simpleProgram(goal: Program['goal'] = 'strength'): Program {
  return createProgram({
    name: 'Test', goal,
    days: [
      { name: 'A', slots: [{ liftId: 'squat', role: 'main' }, { liftId: 'curl', role: 'accessory' }] },
      { name: 'B', slots: [{ liftId: 'bench', role: 'main' }] },
    ],
  }, lifts);
}

/** Log every planned set with the same reps and RIR. */
function logAll(plan: PlannedGroup[], reps: (g: PlannedGroup) => number, rir: (g: PlannedGroup) => number): LoggedGroup[] {
  return plan.map((g) => ({
    slotId: g.slotId, groupIndex: g.groupIndex,
    sets: Array.from({ length: g.sets }, () => ({ load: g.load, reps: reps(g), rir: rir(g) })),
  }));
}

test('round5 rounds to nearest 5 lb', () => {
  assert.equal(round5(212.4), 210);
  assert.equal(round5(212.5), 215);
  assert.equal(round5(-3), 0);
});

test('estimate1RM and loadFor are inverses; 1 rep at RIR 0 is the max itself', () => {
  assert.equal(estimate1RM(300, 1, 0), 300);
  const load = loadFor(300, 5, 2);
  assert.ok(Math.abs(estimate1RM(load, 5, 2) - 300) < 1e-9);
  // 5 reps @ RIR 2 = 7 effective reps -> ~81% of max
  assert.ok(Math.abs(load / 300 - 0.811) < 0.002);
});

test('RIR target steps down across the block', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((w) => rirForWeek(3, 1, w, 5)), [3, 3, 2, 2, 1]);
});

test('week-1 loads use one extra RIR and start at the bottom of the rep range', () => {
  const p = simpleProgram('strength');
  const squat = planSession(p, 0)[0];
  assert.equal(squat.reps, 3);
  assert.equal(squat.load, round5(loadFor(315, 3, 3 + 1))); // 3 reps, RIR 4 -> 255
  assert.equal(squat.load, 255);
  assert.equal(squat.restSec, 180);
});

test('hold: reps in range -> same weight, aim +1 rep', () => {
  const p = simpleProgram();
  const plan = planSession(p);
  const { program, adjustments } = applySession(p, lifts, logAll(plan, (g) => g.repMin + 1, (g) => g.rir));
  const squatAdj = adjustments[0];
  assert.equal(squatAdj.outcome, 'hold');
  assert.equal(squatAdj.newLoad, squatAdj.oldLoad);
  assert.equal(program.days[0].slots[0].groups[0].targetReps, 5); // did 4, next 5
});

test('increase: top of range with RIR to spare -> at least +10 lb lower, +5 lb upper, at most 10%', () => {
  let p = simpleProgram();
  // 6 reps at RIR 3 when the plan was 3 at RIR 3: far stronger than planned, so it goes up more.
  const r1 = applySession(p, lifts, logAll(planSession(p), (g) => g.repMax, (g) => g.rir));
  const a1 = r1.adjustments[0];
  assert.equal(a1.outcome, 'increase');
  assert.ok(a1.newLoad - a1.oldLoad >= 10 && a1.newLoad <= a1.oldLoad * 1.1, `${a1.oldLoad} -> ${a1.newLoad}`); // squat
  p = r1.program;
  const r2 = applySession(p, lifts, logAll(planSession(p), (g) => g.repMax, (g) => g.rir));
  const a2 = r2.adjustments[0];
  assert.ok(a2.newLoad - a2.oldLoad >= 5 && a2.newLoad <= a2.oldLoad * 1.1, `${a2.oldLoad} -> ${a2.newLoad}`); // bench
  // reps reset to bottom of range after a load increase
  assert.equal(r2.program.days[1].slots[0].groups[0].targetReps, 3);
});

test('increase: average within 1 rep of the top counts (later sets lose reps to fatigue)', () => {
  const p = simpleProgram(); // strength main: 4 sets x 3-6, week-1 target RIR 3
  const plan = planSession(p);
  const squat = plan[0];
  const logged: LoggedGroup[] = [{
    slotId: squat.slotId, groupIndex: 0,
    sets: [6, 6, 5, 5].map((reps) => ({ load: squat.load, reps, rir: 3 })),
  }];
  assert.equal(applySession(p, lifts, logged).adjustments[0].outcome, 'increase');
  // ...but not if a set fell below the rep minimum
  logged[0].sets = [6, 6, 6, 2].map((reps) => ({ load: squat.load, reps, rir: 3 }));
  assert.equal(applySession(p, lifts, logged).adjustments[0].outcome, 'decrease');
});

test('increase step never exceeds 10% of a light load (min 5 lb)', () => {
  const p = simpleProgram('hypertrophy');
  const plan = planSession(p);
  const { adjustments } = applySession(p, lifts, logAll(plan, (g) => g.repMax, (g) => g.rir));
  const curl = adjustments[1];
  assert.equal(curl.outcome, 'increase');
  assert.ok(curl.newLoad - curl.oldLoad <= Math.max(5, round5(curl.oldLoad * 0.1)));
});

test('decrease: below rep minimum -> at least 5 lb and about 5% lighter, reps reset', () => {
  const p = simpleProgram();
  const plan = planSession(p);
  const { adjustments } = applySession(p, lifts, logAll(plan, (g) => g.repMin - 1, () => 0));
  const a = adjustments[0];
  assert.equal(a.outcome, 'decrease');
  assert.ok(a.newLoad <= Math.min(round5(a.oldLoad * 0.95), a.oldLoad - 5));
  assert.ok(a.newLoad >= a.oldLoad * 0.9 - 2.5, 'never more than about 10% down in one session');
});

test('blend: reps in range but sets far easier than planned nudge the weight up one step', () => {
  const p = simpleProgram();
  const plan = planSession(p);
  const squat = plan[0]; // 3 reps at RIR 3 planned
  const logged: LoggedGroup[] = [{
    slotId: squat.slotId, groupIndex: 0,
    sets: [6, 4, 4, 4].map((reps) => ({ load: squat.load, reps, rir: 4 })),
  }];
  const a = applySession(p, lifts, logged).adjustments[0];
  assert.equal(a.outcome, 'hold');
  assert.equal(a.newLoad, squat.load + 5);
  assert.equal(a.newTargetReps, 5);
});

test('blend: sets close to the plan keep pure double progression', () => {
  const p = simpleProgram();
  const plan = planSession(p);
  const squat = plan[0];
  const logged: LoggedGroup[] = [{ slotId: squat.slotId, groupIndex: 0, sets: [4, 4, 4, 4].map((reps) => ({ load: squat.load, reps, rir: 3 })) }];
  const a = applySession(p, lifts, logged).adjustments[0];
  assert.equal(a.outcome, 'hold');
  assert.equal(a.newLoad, squat.load);
});

test('decrease: sets much harder than target RIR', () => {
  const p = simpleProgram();
  const plan = planSession(p); // week 1 strength main target RIR 3
  const { adjustments } = applySession(p, lifts, logAll(plan, (g) => g.repMin, (g) => g.rir - 2));
  assert.equal(adjustments[0].outcome, 'decrease');
});

test('estimated max moves at most 5% per session, and is smoothed', () => {
  const p = simpleProgram();
  const plan = planSession(p);
  // A huge set: 255 x 6 @ RIR 4 -> raw estimate ~ 255*(1+10/30)=340 (+8%)
  const { program } = applySession(p, lifts, logAll(plan, (g) => g.repMax, () => 4));
  const e = program.e1rm.squat;
  assert.ok(e > 315 && e <= 315 * 1.025 + 1, `e1rm ${e}`);
});

test('weeks advance after all days; deload after the block; new block resets', () => {
  let p = simpleProgram();
  const finishDay = () => {
    p = applySession(p, lifts, logAll(planSession(p), (g) => g.reps, (g) => g.rir)).program;
  };
  assert.equal(p.week, 1);
  finishDay(); finishDay();
  assert.equal(p.week, 2);
  for (let i = 0; i < 2 * 4; i++) finishDay(); // weeks 2-5
  assert.equal(p.isDeloadWeek, true);
  const deload = planSession(p);
  assert.equal(deload[0].sets, 2); // 4 sets halved
  assert.equal(deload[0].rir, 4);
  const loadsBefore = JSON.stringify(p.days.map((d) => d.slots.map((s) => s.groups.map((g) => g.load))));
  finishDay(); finishDay();
  assert.equal(p.isDeloadWeek, false);
  // loads carry over into the new block (no unearned drop)
  assert.equal(JSON.stringify(p.days.map((d) => d.slots.map((s) => s.groups.map((g) => g.load)))), loadsBefore);
  assert.equal(p.block, 2);
  assert.equal(p.week, 1);
});

test('two bad sessions in a row suggest a deload; accepting it starts one now', () => {
  let p = simpleProgram();
  for (let i = 0; i < 2; i++) {
    p = applySession(p, lifts, logAll(planSession(p), (g) => g.repMin - 1, () => 0)).program;
  }
  assert.equal(p.deloadSuggested, true);
  p = startDeloadNow(p);
  assert.equal(p.isDeloadWeek, true);
  assert.equal(p.nextDayIndex, 0);
});

test('input program is not mutated by applySession', () => {
  const p = simpleProgram();
  const before = JSON.stringify(p);
  applySession(p, lifts, logAll(planSession(p), (g) => g.repMax, (g) => g.rir));
  assert.equal(JSON.stringify(p), before);
});

test('weekly volume counts direct sets as 1 and indirect as 0.5', () => {
  const p = simpleProgram('hypertrophy');
  const v = weeklySetsPerMuscle(p, lifts);
  assert.equal(v.quads, 3);
  assert.equal(v.hamstrings, 1.5);
  assert.equal(v.triceps, 1.5);
});

test('checks flag low volume (growth goals) and low frequency (strength goal)', () => {
  const hyp = checkProgram(simpleProgram('hypertrophy'), lifts);
  assert.ok(hyp.some((w) => w.kind === 'low-volume'));
  const str = checkProgram(simpleProgram('strength'), lifts);
  assert.ok(str.some((w) => w.kind === 'low-frequency'));
});

test('resyncWithMaxes recomputes loads and estimated max from updated maxes', () => {
  const p = simpleProgram('strength');
  const updated = lifts.map((l) => (l.id === 'squat' ? { ...l, oneRM: 335 } : l));
  const r = resyncWithMaxes(p, updated);
  assert.equal(r.e1rm.squat, 335);
  assert.equal(r.days[0].slots[0].groups[0].load, round5(loadFor(335, 3, 3 + 1)));
  assert.equal(p.e1rm.squat, 315); // input untouched
});

test('powerbuilding main lift has a top set and back-off sets', () => {
  const plan = planSession(simpleProgram('powerbuilding'), 0).filter((g) => g.liftId === 'squat');
  assert.deepEqual(plan.map((g) => [g.label, g.sets]), [['Top set', 1], ['Back-off', 3]]);
  assert.ok(plan[0].load > plan[1].load);
});

test('lift input validation catches typos and unusable input', async () => {
  const { validateLift, validateRepSet, isSuspiciousChange } = await import('./validate');
  assert.equal(validateLift('Squat', 315, 1), null);
  assert.match(validateLift('', 315, 1)!, /name/);
  assert.match(validateLift('Squat', 3150, 1)!, /typo/);
  assert.match(validateLift('Squat', 315, 0)!, /muscle/);
  assert.equal(validateRepSet(275, 5), null);
  assert.match(validateRepSet(275, 20)!, /15 reps/);
  assert.equal(isSuspiciousChange(315, 330), false);
  assert.equal(isSuspiciousChange(315, 3150), true);
});

test('big compounds default to main lift; RDL and curls default to accessory', async () => {
  const { suggestedRole } = await import('./presets');
  assert.equal(suggestedRole('Bench Press', false), 'main');
  assert.equal(suggestedRole('Back Squat', false), 'main');
  assert.equal(suggestedRole('Romanian Deadlift', false), 'accessory');
  assert.equal(suggestedRole('Biceps Curl', false), 'accessory');
  assert.equal(suggestedRole('Biceps Curl', true), 'main');
});

test('estimated max does not drop after a session that went as planned', () => {
  const p = simpleProgram('strength');
  const plan = planSession(p);
  // Bench-style easy set: planned weight and reps at the target RIR -> raw estimate below the max.
  const { program } = applySession(p, lifts, logAll(plan, (g) => g.reps, (g) => g.rir));
  assert.equal(program.e1rm.squat, 315);
});

test('estimated max can drop when a session goes worse than planned', () => {
  const p = simpleProgram('strength');
  const { program } = applySession(p, lifts, logAll(planSession(p), (g) => g.repMin - 1, () => 0));
  assert.ok(program.e1rm.squat < 315);
});
