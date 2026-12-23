// Adjusting weights during a workout from how each set went (RIR-based autoregulation).
//
// You start each exercise with a suggested weight and try to hit the target reps and RIR.
// After each set, the app estimates how strong you are today from that set and, if the set was
// off by more than about a rep, changes the weight of the sets still to come so they land on target.
import { estimate1RM } from './math';
import { fitLoad, roundTo, stepFor } from './locations';
import type { Location, LoggedSet, PlannedGroup } from './types';
import type { Loading } from './library';

/**
 * Normal fatigue: at the same weight, each later set has about one rep fewer in the tank. With
 * 2 minutes of rest, trained men kept their reps for the first two sets, then lost 8-29% over
 * sets 3-5 (Ratamess 2007). One rep per set is a simple middle ground for sets of 5-12.
 */
export const FATIGUE_REPS_PER_SET = 1;

/** RIR estimates are typically off by about a rep (Halperin 2022), so smaller misses don't change the weight. */
export const DEADBAND_REPS = 1;

/** One set can move the next set's weight by at most 10%, in case a set was mis-logged. */
export const MAX_SET_CHANGE = 0.1;

/**
 * Estimated max from one set, corrected for the fatigue of the sets before it in the same group
 * (set 3 at RIR 1 counts like set 1 at RIR 3).
 */
export function freshEstimate(set: LoggedSet, setIndex: number): number {
  return estimate1RM(set.load, set.reps, set.rir + setIndex * FATIGUE_REPS_PER_SET);
}

/**
 * Today's estimate from a group for planning the next session: the best single set, without the
 * fatigue correction, so logging the same RIR on every set can't inflate it.
 */
export function bestEstimate(sets: LoggedSet[]): number {
  return sets.reduce((best, s) => (s.load > 0 && s.reps > 0 ? Math.max(best, estimate1RM(s.load, s.reps, s.rir)) : best), 0);
}

/** Reps-plus-RIR you'd have at `load` given an estimated max (inverse of the Epley estimate). */
function effortAt(e1rm: number, load: number): number {
  return load > 0 ? 30 * (e1rm / load - 1) : 0;
}

export interface SetAdjustment {
  load: number;
  /** Positive: the set was easier than planned (reps to spare); negative: harder than normal fatigue explains. */
  offBy: number;
}

/**
 * Move toward the ideal weight, at most 10% (rounding never pushes past that), in the location's steps.
 * With light weights one step can be more than 10% (30 to 35 lb dumbbells): then one step is taken if
 * it lands closer to the target than staying put.
 */
function towards(ideal: number, from: number, loading: Loading, location: Location | undefined, e1: number, target: number): number {
  const lo = from * (1 - MAX_SET_CHANGE);
  const hi = from * (1 + MAX_SET_CHANGE);
  const step = stepFor(loading, location);
  let load = fitLoad(Math.min(Math.max(ideal, lo), hi), loading, location).load;
  if (load > hi) load -= step;
  if (load < lo) load += step;
  if (load === from) {
    const next = fitLoad(from + Math.sign(ideal - from) * step, loading, location).load;
    if (next > 0 && next !== from && Math.abs(effortAt(e1, next) - target) < Math.abs(effortAt(e1, from) - target)) load = next;
  }
  return load;
}

/**
 * The weight for the next sets of a group after set `setIndex` was done, or null to keep it.
 * Fatigue only works one way: a later set that's harder than set 1 is expected (about a rep per set),
 * but hitting the target exactly on a later set doesn't count as being stronger.
 */
export function nextSetLoad(
  plan: PlannedGroup, done: LoggedSet, setIndex: number, loading: Loading, location?: Location,
): SetAdjustment | null {
  if (loading === 'bodyweight' || done.load <= 0 || done.reps <= 0) return null;
  const target = Math.min(plan.reps + plan.rir, 15);
  const effort = Math.min(done.reps + done.rir, 15);
  const easier = effort - target;
  const harder = effort + setIndex * FATIGUE_REPS_PER_SET - target;
  let e1: number;
  let offBy: number;
  if (easier > DEADBAND_REPS && !plan.deload) {
    e1 = estimate1RM(done.load, done.reps, done.rir);
    offBy = easier;
  } else if (harder < -DEADBAND_REPS) {
    e1 = freshEstimate(done, setIndex);
    offBy = harder;
  } else {
    return null;
  }
  // The weight that gives the target reps and RIR when fresh; later sets then drift by normal fatigue.
  const load = towards(e1 / (1 + target / 30), done.load, loading, location, e1, target);
  return load === done.load ? null : { load, offBy: Math.round(offBy) };
}

/**
 * The starting weight for a later group of the same exercise (e.g. back-off sets after a top set),
 * from the set just done. Null when the pre-filled weight is already within about a rep.
 */
export function laterGroupLoad(
  plan: PlannedGroup, currentLoad: number, done: LoggedSet, setIndex: number, loading: Loading, location?: Location,
): number | null {
  if (loading === 'bodyweight' || currentLoad <= 0 || done.load <= 0 || done.reps <= 0) return null;
  const target = Math.min(plan.reps + plan.rir, 15);
  const plain = estimate1RM(done.load, done.reps, done.rir);
  const fresh = freshEstimate(done, setIndex);
  let e1: number;
  if (effortAt(plain, currentLoad) - target > DEADBAND_REPS && !plan.deload) e1 = plain;
  else if (effortAt(fresh, currentLoad) - target < -DEADBAND_REPS) e1 = fresh;
  else return null;
  const load = towards(e1 / (1 + target / 30), currentLoad, loading, location, e1, target);
  return load === currentLoad ? null : load;
}

/** The weight most sets were done with (ties go to the later weight): what you settled on. */
export function settledLoad(sets: LoggedSet[]): number {
  const counts = new Map<number, number>();
  for (const s of sets) counts.set(s.load, (counts.get(s.load) ?? 0) + 1);
  let best = sets[sets.length - 1]?.load ?? 0;
  for (const s of [...sets].reverse()) if ((counts.get(s.load) ?? 0) > (counts.get(best) ?? 0)) best = s.load;
  return best;
}

/** Half of the gap between two weights, in whole location steps (gaps under two steps give 0). */
export function halfGap(from: number, to: number, loading: Loading, location?: Location): number {
  const step = stepFor(loading, location);
  const half = (to - from) / 2;
  return Math.sign(half) * roundTo(Math.floor(Math.abs(half) / step) * step, step);
}
