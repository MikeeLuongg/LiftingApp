// Locations: what equipment a place has, and how that limits the weights you can use there.
import { LIBRARY, type Equipment, type LibraryExercise, type Loading } from './library';
import { loadFor } from './math';
import type { Lift, Location, LocationLimits, PlannedGroup, Program } from './types';

export const DEFAULT_LIMITS: LocationLimits = { plateStep: 5, dumbbellMax: 100, dumbbellStep: 5, stackStep: 10 };

/** Reps can go this far past the top of the range when the weight can't go up. */
export const EXTRA_REPS_WHEN_CAPPED = 5;

export function liftLoading(lift: Pick<Lift, 'loading'> | undefined): Loading {
  return lift?.loading ?? 'barbell';
}

export function isBodyweight(lift: Pick<Lift, 'loading'> | undefined): boolean {
  return liftLoading(lift) === 'bodyweight';
}

/** Round to the nearest step (e.g. 5 lb, or 2.5 lb with small plates). Never below 0. */
export function roundTo(lb: number, step: number): number {
  const s = step > 0 ? step : 5;
  return Math.max(0, Math.round(Math.round(lb / s) * s * 100) / 100);
}

/** The smallest weight change possible for this kind of loading at a location. */
export function stepFor(loading: Loading, location?: Location): number {
  if (!location) return 5;
  const l = location.limits;
  switch (loading) {
    case 'barbell': case 'plates': return l.plateStep;
    case 'dumbbell': case 'kettlebell': return l.dumbbellStep;
    case 'stack': return l.stackStep;
    case 'bodyweight': return location.equipment.includes('dumbbells') ? l.dumbbellStep : l.plateStep;
  }
}

/** The heaviest weight available for this kind of loading at a location (added weight for bodyweight). */
export function maxFor(loading: Loading, location?: Location): number {
  if (!location) return Infinity;
  if (loading === 'dumbbell' || loading === 'kettlebell') return location.limits.dumbbellMax;
  if (loading === 'bodyweight') {
    if (location.equipment.includes('barbell')) return Infinity; // plates on a dip belt
    if (location.equipment.includes('dumbbells')) return location.limits.dumbbellMax;
    return 0;
  }
  return Infinity;
}

/** A weight rounded to what the location has, and capped at its heaviest. */
export function fitLoad(load: number, loading: Loading, location?: Location): { load: number; capped: boolean } {
  const rounded = roundTo(load, stepFor(loading, location));
  const max = maxFor(loading, location);
  return rounded > max ? { load: max, capped: true } : { load: rounded, capped: false };
}

export function hasEquipment(item: { equipment?: Equipment[] }, location?: Location): boolean {
  if (!location) return true;
  return (item.equipment ?? []).every((e) => location.equipment.includes(e));
}

/** Library exercises for the same movement that this location can do, best matches first. */
export function substitutesFor(lift: Lift, location: Location | undefined, lifts: Lift[], limit = 4): LibraryExercise[] {
  if (!lift.pattern) return [];
  const owned = new Set(lifts.map((l) => l.libraryId).filter(Boolean));
  const score = (e: LibraryExercise) =>
    (owned.has(e.id) ? 100 : 0)
    + 10 * e.primary.filter((m) => lift.primary.includes(m)).length
    + (e.loading === liftLoading(lift) ? 1 : 0);
  return LIBRARY
    .filter((e) => e.pattern === lift.pattern && e.id !== lift.libraryId && hasEquipment(e, location))
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

/** Reps that make `load` about as hard as the plan, from the estimated max. */
function repsAt(e1rm: number, load: number, rir: number): number {
  if (load <= 0 || e1rm <= 0) return 0;
  return Math.round(30 * (e1rm / load - 1) - rir);
}

function unit(loading: Loading): string {
  return loading === 'dumbbell' || loading === 'kettlebell' ? 'lb dumbbells' : 'lb';
}

/**
 * Fit a day's plan to the lifts and today's location: mark weights to calibrate, round weights
 * to what the location has, and when its heaviest weight is too light, raise the reps instead.
 */
export function adaptPlan(plan: PlannedGroup[], program: Program, lifts: Lift[], location?: Location): PlannedGroup[] {
  const byId = new Map(lifts.map((l) => [l.id, l]));
  return plan.map((p) => {
    const lift = byId.get(p.liftId);
    const loading = liftLoading(lift);
    if (loading !== 'bodyweight' && p.load === 0) return { ...p, calibrate: true };
    const fit = fitLoad(p.load, loading, location);
    if (!fit.capped) return { ...p, load: fit.load };
    const e1 = program.e1rm[p.liftId] ?? 0;
    const reps = Math.min(Math.max(repsAt(e1, fit.load, p.rir), p.reps), p.repMax + EXTRA_REPS_WHEN_CAPPED);
    const where = location ? ` at ${location.name}` : '';
    const note = loading === 'bodyweight' && fit.load === 0
      ? `No way to add weight${where}, so do bodyweight only. Keep the same effort (RIR), so expect more reps.`
      : `Heaviest here is ${fit.load} ${unit(loading)}${where}, so aim for ${reps} reps instead. Your regular weight stays at ${p.load} lb.`;
    return { ...p, load: fit.load, reps, note, keepLoad: true };
  });
}

/** Weight for a swapped-in exercise: from your max if known, otherwise pick it in the first set. */
export function planForSwap(p: PlannedGroup, sub: Lift, location?: Location): PlannedGroup {
  const loading = liftLoading(sub);
  let load = 0;
  if (loading === 'bodyweight') load = sub.startLoad ?? 0;
  else if (sub.oneRM > 0) load = fitLoad(loadFor(sub.oneRM, p.reps, p.rir + 1), loading, location).load;
  return {
    ...p,
    liftId: sub.id,
    swappedFrom: p.liftId,
    load,
    calibrate: loading !== 'bodyweight' && load === 0,
    keepLoad: undefined,
    note: undefined,
  };
}

/** A new lift made from a library exercise. Its max is unknown until you enter it or calibrate. */
export function liftFromLibrary(e: LibraryExercise, id: string): Lift {
  return {
    id, name: e.name, oneRM: 0, region: e.region, primary: [...e.primary], secondary: [...e.secondary],
    libraryId: e.id, loading: e.loading, equipment: [...e.equipment], pattern: e.pattern,
    ...(e.loading === 'bodyweight' ? { startLoad: 0 } : {}),
  };
}

/** Stable id for the lift made from a library exercise, so history stays together. */
export function libraryLiftId(e: LibraryExercise): string {
  return `lib_${e.id}`;
}

/** Your lift for a library exercise if you have one, otherwise a new one (not saved yet). */
export function resolveLibraryLift(lifts: Lift[], e: LibraryExercise): { lift: Lift; isNew: boolean } {
  const existing = lifts.find((l) => l.libraryId === e.id);
  return existing ? { lift: existing, isNew: false } : { lift: liftFromLibrary(e, libraryLiftId(e)), isNew: true };
}
