// One-off workouts: not part of any program. Start blank or from a program day, add exercises as
// you go. Weights are suggested and adjusted set to set like program workouts (see engine/autoregulate),
// and finishing saves the workout to history and fills in maxes you haven't set, without touching programs.
import { bestEstimate } from '../engine/autoregulate';
import { adaptPlan, fitLoad, isBodyweight, liftLoading } from '../engine/locations';
import { loadFor, round5 } from '../engine/math';
import { makeId, planSession } from '../engine/program';
import type { Lift, Location, LoggedSet, PlannedGroup, Program } from '../engine/types';
import type { ActiveWorkout, SessionRecord, WorkoutGroup } from './workout';

export interface ExerciseSpec {
  sets: number;
  reps: number;
  rir: number;
  restSec: number;
}

/** 3 sets of 8 at 2 reps in reserve: a middle-of-the-road start you can change. */
export const DEFAULT_SPEC: ExerciseSpec = { sets: 3, reps: 8, rir: 2, restSec: 120 };

/** Longer rests for heavy, low-rep work (Schoenfeld 2016; Singer 2024). */
export function defaultRest(reps: number): number {
  return reps <= 6 ? 180 : 120;
}

/** The best current estimate of your max: the active program's estimate, else what you entered. */
export function currentMax(lift: Lift, programs: Program[], activeProgramId: string | null): number {
  const active = programs.find((p) => p.id === activeProgramId);
  return active?.e1rm[lift.id] ?? lift.oneRM;
}

function groupFrom(plan: PlannedGroup): WorkoutGroup {
  return { plan, sets: Array.from({ length: plan.sets }, () => ({ load: plan.load, reps: plan.reps, rir: plan.rir, done: false })) };
}

/** Start a one-off workout, empty or copied from a program day (with that day's current weights). */
export function startFreestyle(nowIso: string, opts: {
  name: string; location?: Location; lifts: Lift[]; from?: { program: Program; dayIndex: number };
}): ActiveWorkout {
  // New ids, so nothing links back to the program; groups of one exercise keep sharing an id,
  // so back-off sets still follow how the top set went.
  const ids = new Map<string, string>();
  const newId = (slotId: string) => ids.get(slotId) ?? (ids.set(slotId, makeId('free')), ids.get(slotId)!);
  const groups = opts.from
    ? adaptPlan(planSession(opts.from.program, opts.from.dayIndex), opts.from.program, opts.lifts, opts.location)
      .map((p) => groupFrom({ ...p, slotId: newId(p.slotId), keepLoad: undefined }))
    : [];
  return {
    programId: '', dayIndex: -1, startedAt: nowIso, rest: null, groups, freestyle: true, name: opts.name,
    ...(opts.location ? { locationId: opts.location.id } : {}),
  };
}

/** Add an exercise with a suggested first-set weight from your max (or pick it yourself if unknown). */
export function addExercise(w: ActiveWorkout, lift: Lift, spec: ExerciseSpec, max: number, location?: Location): ActiveWorkout {
  const loading = liftLoading(lift);
  let load = 0;
  if (loading === 'bodyweight') load = lift.startLoad ?? 0;
  else if (max > 0) load = fitLoad(loadFor(max, spec.reps, spec.rir), loading, location).load;
  const plan: PlannedGroup = {
    slotId: makeId('free'), liftId: lift.id, groupIndex: 0, label: 'Working',
    sets: spec.sets, load, reps: spec.reps, repMin: spec.reps, repMax: spec.reps, rir: spec.rir, restSec: spec.restSec,
    ...(loading !== 'bodyweight' && load === 0 ? { calibrate: true } : {}),
  };
  return { ...w, groups: [...w.groups, groupFrom(plan)] };
}

/** One more set, like the group's last set. */
export function addSet(w: ActiveWorkout, groupIndex: number): ActiveWorkout {
  return {
    ...w,
    groups: w.groups.map((g, i) => {
      if (i !== groupIndex) return g;
      const last = g.sets[g.sets.length - 1];
      const set = last ? { load: last.load, reps: g.plan.reps, rir: g.plan.rir, done: false } : { load: g.plan.load, reps: g.plan.reps, rir: g.plan.rir, done: false };
      return { ...g, plan: { ...g.plan, sets: g.plan.sets + 1 }, sets: [...g.sets, set] };
    }),
  };
}

export function removeExercise(w: ActiveWorkout, groupIndex: number): ActiveWorkout {
  return { ...w, groups: w.groups.filter((_, i) => i !== groupIndex) };
}

/**
 * Finish a one-off workout: save it to history, and give a max to lifts that didn't have one.
 * Programs aren't changed. Returns null if no set was done.
 */
export function completeFreestyle(
  lifts: Lift[], w: ActiveWorkout, id: string, nowIso: string,
): { session: SessionRecord; lifts: Lift[] } | null {
  const done: LoggedSet[][] = w.groups.map((g) => g.sets.filter((s) => s.done).map(({ load, reps, rir }) => ({ load, reps, rir })));
  if (done.every((d) => d.length === 0)) return null;
  const nameOf = (liftId: string) => lifts.find((l) => l.id === liftId)?.name ?? 'Deleted lift';

  const best: Record<string, number> = {};
  w.groups.forEach((g, i) => { best[g.plan.liftId] = Math.max(best[g.plan.liftId] ?? 0, bestEstimate(done[i])); });
  const updated = lifts.map((l) => (l.oneRM > 0 || isBodyweight(l) || !best[l.id] ? l : { ...l, oneRM: round5(best[l.id]) }));

  return {
    lifts: updated,
    session: {
      id, programId: '', programName: 'One-off workout', date: nowIso, startedAt: w.startedAt,
      block: 0, week: 0, isDeload: false, dayIndex: -1, dayName: w.name?.trim() || 'One-off workout',
      groups: w.groups
        .map((g, i) => ({ liftId: g.plan.liftId, liftName: nameOf(g.plan.liftId), label: g.plan.label, planned: g.plan, sets: done[i] }))
        .filter((g) => g.sets.length > 0),
      adjustments: [], e1rmBefore: {}, e1rmAfter: {}, freestyle: true,
    },
  };
}
