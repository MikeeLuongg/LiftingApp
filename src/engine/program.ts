// Program engine: build a program from your maxes, plan each session, and adjust
// future weights from what you logged (double progression + RIR autoregulation).
import { bestEstimate, halfGap, settledLoad } from './autoregulate';
import { weeklyTarget } from './builder';
import { DEFAULT_BLOCK_WEEKS, DELOAD_RIR, GOALS } from './goals';
import { MUSCLE_LABEL } from './muscles';
import { EXTRA_REPS_WHEN_CAPPED, fitLoad, isBodyweight, liftLoading, maxFor, roundTo, stepFor } from './locations';
import { clamp, estimate1RM, loadFor, rirForWeek, round5 } from './math';
import type { Loading } from './library';
import type {
  Adjustment, DayPlan, Goal, Lift, Location, LoggedGroup, Muscle, PlannedGroup, Program, Role, SetGroupState,
} from './types';

let idCounter = 0;
export function makeId(prefix = 'id'): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export interface NewProgramInput {
  name: string;
  goal: Goal;
  days: { name: string; slots: { liftId: string; role: Role }[] }[];
  blockWeeks?: number;
  locationId?: string;
  priorityMuscles?: Muscle[];
  sessionMinutes?: number;
}

/**
 * Starting weight for a set group: from your max (with one extra rep in reserve), rounded to the
 * location's steps. 0 = calibrate in the first workout. Bodyweight lifts start at their added weight.
 */
function startingLoad(lift: Lift, reps: number, rir: number, location?: Location): number {
  if (isBodyweight(lift)) return fitLoad(lift.startLoad ?? 0, 'bodyweight', location).load;
  if (lift.oneRM <= 0) return 0;
  return fitLoad(loadFor(lift.oneRM, reps, rir + 1), liftLoading(lift), location).load;
}

/** Biggest single-session change to the estimated max (fraction). */
const E1RM_MAX_CHANGE = 0.05;
/**
 * How much one session moves the smoothed estimate toward the measured value.
 * 0.5 suits experienced lifters, whose RIR estimates are more reliable.
 */
const E1RM_SMOOTHING = 0.5;
/** A load drop after a bad session. */
const DECREASE_FRACTION = 0.05;
/** Never raise a load by more than this fraction in one step. */
const MAX_INCREASE_FRACTION = 0.1;

function liftMap(lifts: Lift[]): Map<string, Lift> {
  return new Map(lifts.map((l) => [l.id, l]));
}

/** Create a program. Week-1 loads use one extra rep in reserve in case your maxes are stale. */
export function createProgram(input: NewProgramInput, lifts: Lift[], location?: Location): Program {
  const preset = GOALS[input.goal];
  const byId = liftMap(lifts);
  const blockWeeks = input.blockWeeks ?? DEFAULT_BLOCK_WEEKS;
  const e1rm: Record<string, number> = {};

  const days: DayPlan[] = input.days.map((d) => ({
    name: d.name,
    slots: d.slots.map((s) => {
      const lift = byId.get(s.liftId);
      if (!lift) throw new Error(`Unknown lift ${s.liftId}`);
      if (!isBodyweight(lift) && lift.oneRM > 0) e1rm[lift.id] = lift.oneRM;
      const groups: SetGroupState[] = preset.groups[s.role].map((spec) => ({
        spec: { ...spec },
        targetReps: spec.repMin,
        load: startingLoad(lift, spec.repMin, spec.rirStart, location),
      }));
      return { id: makeId('slot'), liftId: lift.id, role: s.role, groups };
    }),
  }));

  return {
    id: makeId('prog'),
    name: input.name,
    goal: input.goal,
    createdAt: new Date().toISOString(),
    days,
    blockWeeks,
    block: 1,
    week: 1,
    isDeloadWeek: false,
    nextDayIndex: 0,
    e1rm,
    badSessionStreak: 0,
    deloadSuggested: false,
    ...(input.locationId ? { locationId: input.locationId } : {}),
    ...(input.priorityMuscles?.length ? { priorityMuscles: [...input.priorityMuscles] } : {}),
    ...(input.sessionMinutes ? { sessionMinutes: input.sessionMinutes } : {}),
  };
}

/** The sets, weights, reps, RIR and rest for a day of the program. */
export function planSession(program: Program, dayIndex = program.nextDayIndex): PlannedGroup[] {
  const day = program.days[dayIndex];
  if (!day) return [];
  const out: PlannedGroup[] = [];
  for (const slot of day.slots) {
    slot.groups.forEach((g, groupIndex) => {
      const { spec } = g;
      if (program.isDeloadWeek) {
        const e1 = program.e1rm[slot.liftId] ?? 0;
        out.push({
          slotId: slot.id, liftId: slot.liftId, groupIndex, label: `${spec.label} (deload)`,
          sets: Math.ceil(spec.sets / 2),
          load: Math.min(g.load, round5(loadFor(e1, spec.repMin, DELOAD_RIR))),
          reps: spec.repMin, repMin: spec.repMin, repMax: spec.repMax,
          rir: DELOAD_RIR, restSec: spec.restSec, deload: true,
        });
      } else {
        out.push({
          slotId: slot.id, liftId: slot.liftId, groupIndex, label: spec.label,
          sets: spec.sets, load: g.load, reps: g.targetReps,
          repMin: spec.repMin, repMax: spec.repMax,
          rir: rirForWeek(spec.rirStart, spec.rirEnd, program.week, program.blockWeeks),
          restSec: spec.restSec,
        });
      }
    });
  }
  return out;
}

/** +10 lb lower body, +5 lb upper body, at most ~10% of the load, at least the location's smallest step. */
function increaseStep(load: number, lift: Lift, step: number): number {
  const regionStep = lift.region === 'lower' ? 10 : 5;
  const cap = Math.max(step, roundTo(load * MAX_INCREASE_FRACTION, step));
  return Math.max(step, roundTo(Math.min(regionStep, cap), step));
}

/**
 * Apply a finished session: adjust each set group (double progression + RIR),
 * update estimated maxes, check for fatigue, and advance to the next day/week/block.
 * Returns a new Program object (the input is not mutated).
 */
export function applySession(
  input: Program, lifts: Lift[], logged: LoggedGroup[], location?: Location,
): { program: Program; adjustments: Adjustment[] } {
  const program: Program = structuredClone(input);
  const byId = liftMap(lifts);
  const day = program.days[program.nextDayIndex];
  const adjustments: Adjustment[] = [];
  /** Best estimated max per lift from this session's sets (weighted lifts only). */
  const measured: Record<string, number> = {};

  for (const lg of logged) {
    const slot = day?.slots.find((s) => s.id === lg.slotId);
    const lift = slot ? byId.get(slot.liftId) : undefined;
    if (!lift || isBodyweight(lift)) continue;
    for (const s of lg.sets) {
      if (s.load > 0 && s.reps > 0) measured[lift.id] = Math.max(measured[lift.id] ?? 0, estimate1RM(s.load, s.reps, s.rir));
    }
  }

  if (day && !program.isDeloadWeek) {
    /** Lifts where a set group went worse than planned this session. */
    const underperformed = new Set<string>();

    for (const lg of logged) {
      const slot = day.slots.find((s) => s.id === lg.slotId);
      const g = slot?.groups[lg.groupIndex];
      const lift = slot ? byId.get(slot.liftId) : undefined;
      if (!slot || !g || !lift || lg.sets.length === 0) continue;

      const { spec } = g;
      const loading = liftLoading(lift);
      const bodyweight = loading === 'bodyweight';
      const step = stepFor(loading, location);
      const targetRir = rirForWeek(spec.rirStart, spec.rirEnd, program.week, program.blockWeeks);
      // Weights can change set to set during the workout: judge from the weight you settled on.
      const base = settledLoad(lg.sets);
      const avgRir = lg.sets.reduce((a, s) => a + s.rir, 0) / lg.sets.length;
      const minReps = Math.min(...lg.sets.map((s) => s.reps));

      if (lg.keepLoad) {
        adjustments.push({
          slotId: slot.id, groupIndex: lg.groupIndex, outcome: 'hold',
          oldLoad: g.load, newLoad: g.load, newTargetReps: g.targetReps,
          reason: `The weight was limited by the equipment here, so your regular ${g.load} lb stays for next time.`,
        });
        continue;
      }

      const tooHard = minReps < spec.repMin || avgRir <= targetRir - 2;
      // Later sets always lose a rep or two to fatigue, so judge the top of the range on the
      // average: within 1 rep of repMax, no set below repMin, and not harder than the RIR target.
      const avgReps = lg.sets.reduce((a, s) => a + s.reps, 0) / lg.sets.length;
      const topReached = avgReps >= spec.repMax - (lg.sets.length > 1 ? 1 : 0) && avgRir >= targetRir;

      const added = bodyweight ? ' added' : '';
      let adj: Adjustment;
      if (tooHard && bodyweight && base === 0) {
        adj = {
          slotId: slot.id, groupIndex: lg.groupIndex, outcome: 'hold',
          oldLoad: 0, newLoad: 0, newTargetReps: spec.repMin,
          reason: `That was harder than planned. Bodyweight only is the lightest option, so aim for ${spec.repMin} reps next time, or swap in an easier variation.`,
        };
      } else if (tooHard) {
        const newLoad = Math.min(roundTo(base * (1 - DECREASE_FRACTION), step), base - step);
        adj = {
          slotId: slot.id, groupIndex: lg.groupIndex, outcome: 'decrease',
          oldLoad: base, newLoad: Math.max(newLoad, 0), newTargetReps: spec.repMin,
          reason: minReps < spec.repMin
            ? `You got ${minReps} reps, below the ${spec.repMin}-rep minimum, so the${added} weight drops about 5%.`
            : `Sets were about ${Math.round(targetRir - avgRir)} reps harder than the RIR ${targetRir} target, so the${added} weight drops about 5%.`,
        };
      } else if (topReached) {
        const inc = increaseStep(base, lift, step);
        const max = maxFor(loading, location);
        if (base + inc > max) {
          // Can't go heavier here: keep adding reps past the top of the range instead.
          const cap = spec.repMax + EXTRA_REPS_WHEN_CAPPED;
          const next = Math.min(Math.max(minReps + 1, g.targetReps), cap);
          adj = {
            slotId: slot.id, groupIndex: lg.groupIndex, outcome: 'hold',
            oldLoad: base, newLoad: base, newTargetReps: next,
            reason: bodyweight && max === 0
              ? `You reached the top of the rep range. There's no way to add weight here, so keep adding reps (up to ${cap}).`
              : `You reached the top of the rep range, but ${base} lb is the heaviest here, so keep adding reps (up to ${cap}).`,
          };
        } else {
          adj = {
            slotId: slot.id, groupIndex: lg.groupIndex, outcome: 'increase',
            oldLoad: base, newLoad: base + inc, newTargetReps: spec.repMin,
            reason: bodyweight && base === 0
              ? `You reached the top of the ${spec.repMin}-${spec.repMax} rep range with reps to spare. Time to add weight: ${inc} lb (hold a dumbbell or use a dip belt), and reps reset to ${spec.repMin}.`
              : `You reached the top of the ${spec.repMin}-${spec.repMax} rep range with reps to spare, so the${added} weight goes up ${inc} lb and reps reset to ${spec.repMin}.`,
          };
        }
      } else {
        const next = clamp(minReps + 1, spec.repMin, spec.repMax);
        adj = {
          slotId: slot.id, groupIndex: lg.groupIndex, outcome: 'hold',
          oldLoad: base, newLoad: base, newTargetReps: next,
          reason: `Reps were in range. Same weight next time, aiming for ${next} reps per set.`,
        };
      }
      // The next time this slot comes round is next week's session; after the last week, a new block
      // starts again at the easier first-week RIR.
      const nextRir = program.week < program.blockWeeks
        ? rirForWeek(spec.rirStart, spec.rirEnd, program.week + 1, program.blockWeeks)
        : spec.rirStart;
      if (!bodyweight && !adj.reason.includes('heaviest here')) blendWithToday(adj, lg, base, step, nextRir, loading, location);
      if (adj.outcome === 'decrease') underperformed.add(lift.id);
      g.load = adj.newLoad;
      g.targetReps = adj.newTargetReps;
      adjustments.push(adj);
    }

    // Update smoothed estimated maxes, limiting how far one session can move them.
    // A session that went as planned only shows you're at least that strong, so the
    // estimate can only go down when a set group actually went worse than planned.
    for (const [liftId, value] of Object.entries(measured)) {
      const prev = program.e1rm[liftId];
      if (!prev) continue; // first estimate: set below
      if (value < prev && !underperformed.has(liftId)) continue;
      const bounded = clamp(value, prev * (1 - E1RM_MAX_CHANGE), prev * (1 + E1RM_MAX_CHANGE));
      program.e1rm[liftId] = Math.round(prev + E1RM_SMOOTHING * (bounded - prev));
    }

    // Fatigue check: a session where at least half the set groups had to drop.
    const drops = adjustments.filter((a) => a.outcome === 'decrease').length;
    if (adjustments.length > 0 && drops / adjustments.length >= 0.5) program.badSessionStreak += 1;
    else program.badSessionStreak = 0;
    if (program.badSessionStreak >= 2) program.deloadSuggested = true;
  }

  calibrate(program, byId, measured, location);
  advance(program);
  return { program, adjustments };
}

/**
 * "Blend both": double progression decides the direction and the rep target; today's best set
 * nudges the weight halfway toward what it predicts for that target, within the direction's limits
 * (an increase stays an increase, a hold moves at most one step).
 */
function blendWithToday(
  adj: Adjustment, lg: LoggedGroup, base: number, step: number, rir: number, loading: Loading, location?: Location,
): void {
  const e1 = bestEstimate(lg.sets);
  if (e1 <= 0 || base <= 0) return;
  const predicted = fitLoad(loadFor(e1, adj.newTargetReps, rir), loading, location).load;
  const planned = adj.newLoad;
  let lo: number;
  let hi: number;
  if (adj.outcome === 'increase') { lo = base + step; hi = Math.max(planned, roundTo(base * (1 + MAX_INCREASE_FRACTION), step)); }
  else if (adj.outcome === 'decrease') { lo = Math.min(planned, roundTo(base * 0.9, step)); hi = base - step; }
  else { lo = base - step; hi = base + step; }
  const blended = fitLoad(clamp(planned + halfGap(planned, predicted, loading, location), lo, hi), loading, location).load;
  if (blended === planned) return;
  adj.newLoad = blended;
  const how = blended > planned ? 'went better' : 'were harder';
  adj.reason = adj.outcome === 'hold'
    ? `Reps were in range, and today’s sets ${how} than planned, so next time is ${blended} lb, aiming for ${adj.newTargetReps} reps per set.`
    : `${adj.reason} Today’s sets ${how} than planned, so it’s ${blended} lb rather than ${planned} lb.`;
}

/**
 * Lifts whose max wasn't known: the first logged sets set the estimated max, and every other
 * set group of that lift still waiting for a weight gets one from it.
 */
function calibrate(program: Program, byId: Map<string, Lift>, measured: Record<string, number>, location?: Location): void {
  for (const [liftId, value] of Object.entries(measured)) {
    if (program.e1rm[liftId]) continue;
    const e1 = Math.round(value);
    program.e1rm[liftId] = e1;
    const lift = byId.get(liftId);
    for (const day of program.days) {
      for (const slot of day.slots) {
        if (slot.liftId !== liftId) continue;
        for (const g of slot.groups) {
          if (g.load > 0) continue;
          const rir = rirForWeek(g.spec.rirStart, g.spec.rirEnd, program.week, program.blockWeeks);
          g.load = fitLoad(loadFor(e1, g.targetReps, rir + 1), liftLoading(lift), location).load;
        }
      }
    }
  }
}

function advance(program: Program): void {
  program.nextDayIndex += 1;
  if (program.nextDayIndex < program.days.length) return;
  program.nextDayIndex = 0;

  if (program.isDeloadWeek) {
    startNewBlock(program);
  } else if (program.week >= program.blockWeeks) {
    program.isDeloadWeek = true;
  } else {
    program.week += 1;
  }
}

/**
 * New block after a deload: weights and rep targets carry over unchanged. RIR targets reset
 * to the easier end of the block; if that makes the rep target too hard, the normal
 * double-progression rules adjust it after the first session.
 */
function startNewBlock(program: Program): void {
  program.block += 1;
  program.week = 1;
  program.isDeloadWeek = false;
  program.deloadSuggested = false;
  program.badSessionStreak = 0;
}

/**
 * After you update a max on the Maxes screen: reset the estimated max for each lift in the
 * program and recompute its weights for the current rep targets and this week's RIR
 * (plus one extra rep in reserve, as in week 1).
 */
export function resyncWithMaxes(input: Program, lifts: Lift[], location?: Location): Program {
  const program: Program = structuredClone(input);
  const byId = liftMap(lifts);
  for (const day of program.days) {
    for (const slot of day.slots) {
      const lift = byId.get(slot.liftId);
      if (!lift || isBodyweight(lift)) continue; // bodyweight lifts have no max to re-sync from
      if (lift.oneRM > 0) program.e1rm[lift.id] = lift.oneRM;
      else delete program.e1rm[lift.id];
      for (const g of slot.groups) {
        const rir = rirForWeek(g.spec.rirStart, g.spec.rirEnd, program.week, program.blockWeeks);
        g.load = startingLoad(lift, g.targetReps, rir, location);
      }
    }
  }
  return program;
}

/** Skip the next day without logging it: no weights change, the program moves on. */
export function skipDay(input: Program): Program {
  const program: Program = structuredClone(input);
  advance(program);
  return program;
}

/** Accept a suggested deload: the current week restarts as a deload week. */
export function startDeloadNow(input: Program): Program {
  const program: Program = structuredClone(input);
  program.isDeloadWeek = true;
  program.nextDayIndex = 0;
  program.deloadSuggested = false;
  program.badSessionStreak = 0;
  return program;
}

/** Dismiss a deload suggestion. */
export function dismissDeload(input: Program): Program {
  return { ...input, deloadSuggested: false, badSessionStreak: 0 };
}

/** Weekly sets per muscle: direct sets count 1, indirect sets count 0.5. */
export function weeklySetsPerMuscle(program: Program, lifts: Lift[]): Partial<Record<Muscle, number>> {
  const byId = liftMap(lifts);
  const totals: Partial<Record<Muscle, number>> = {};
  for (const day of program.days) {
    for (const slot of day.slots) {
      const lift = byId.get(slot.liftId);
      if (!lift) continue;
      const sets = slot.groups.reduce((a, g) => a + g.spec.sets, 0);
      for (const m of lift.primary) totals[m] = (totals[m] ?? 0) + sets;
      for (const m of lift.secondary) totals[m] = (totals[m] ?? 0) + sets * 0.5;
    }
  }
  return totals;
}

/** Priority muscles above this many weekly sets get a warning. */
const PRIORITY_MAX_SETS = 24;

export interface ProgramWarning {
  kind: 'low-volume' | 'high-volume' | 'low-frequency';
  message: string;
}

/** Evidence-based sanity checks shown in the program wizard. */
export function checkProgram(program: Program, lifts: Lift[]): ProgramWarning[] {
  const preset = GOALS[program.goal];
  const warnings: ProgramWarning[] = [];
  const byId = liftMap(lifts);

  const priority = program.priorityMuscles ?? [];
  const totals = weeklySetsPerMuscle(program, lifts);
  if (priority.length > 0) {
    // Priorities should get close to their target; everything else is meant to be at maintenance.
    for (const m of priority) {
      const sets = totals[m] ?? 0;
      const goal = weeklyTarget(program.goal, m, priority);
      if (sets < goal - 3) warnings.push({ kind: 'low-volume', message: `${MUSCLE_LABEL[m]} is a priority but gets ${sets} sets/week. Aim for about ${goal}.` });
      if (sets > PRIORITY_MAX_SETS) warnings.push({ kind: 'high-volume', message: `${MUSCLE_LABEL[m]}: ${sets} sets/week. Past about ${PRIORITY_MAX_SETS}, extra sets add more fatigue than growth for most people.` });
    }
    for (const [m, sets] of Object.entries(totals) as [Muscle, number][]) {
      if (!priority.includes(m) && sets > 20) {
        warnings.push({ kind: 'high-volume', message: `${MUSCLE_LABEL[m]} isn’t a priority but gets ${sets} sets/week. Fewer would leave more recovery for your priorities.` });
      }
    }
  } else if (preset.weeklySetBand) {
    const [lo, hi] = preset.weeklySetBand;
    for (const [muscle, sets] of Object.entries(totals) as [Muscle, number][]) {
      if (sets < lo) warnings.push({ kind: 'low-volume', message: `${MUSCLE_LABEL[muscle]}: ${sets} sets/week. ${lo}-${hi} is the usual target for growth.` });
      if (sets > hi) warnings.push({ kind: 'high-volume', message: `${MUSCLE_LABEL[muscle]}: ${sets} sets/week. Above ${hi}, extra sets give smaller returns and more fatigue.` });
    }
  }

  if (preset.mainLiftFrequency > 1) {
    const counts = new Map<string, number>();
    for (const day of program.days) {
      for (const slot of day.slots) {
        if (slot.role === 'main') counts.set(slot.liftId, (counts.get(slot.liftId) ?? 0) + 1);
      }
    }
    for (const [liftId, n] of counts) {
      if (n < preset.mainLiftFrequency) {
        const name = byId.get(liftId)?.name ?? liftId;
        warnings.push({ kind: 'low-frequency', message: `${name} is trained ${n}x/week. Training a lift ${preset.mainLiftFrequency}x/week helps strength gains.` });
      }
    }
  }
  return warnings;
}
