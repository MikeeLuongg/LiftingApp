// A workout in progress, and turning a finished workout into a saved session.
// Pure functions only, so they can be unit-tested in Node.
import { laterGroupLoad, nextSetLoad } from '../engine/autoregulate';
import { adaptPlan, isBodyweight, liftLoading, planForSwap } from '../engine/locations';
import { estimate1RM, round5 } from '../engine/math';
import { applySession, planSession } from '../engine/program';
import type { Adjustment, Goal, Lift, Location, LoggedGroup, LoggedSet, PlannedGroup, Program } from '../engine/types';

export interface WorkoutSet {
  load: number;
  reps: number;
  rir: number;
  done: boolean;
  /** You typed or stepped this set's weight yourself, so the app won't change it. */
  edited?: boolean;
}

export interface WorkoutGroup {
  plan: PlannedGroup;
  sets: WorkoutSet[];
  /** Why the app changed this group's weights during the workout. */
  note?: string;
}

export interface RestState {
  /** When rest ends, in milliseconds since 1970 (clock time, so it survives the phone locking). */
  endsAt: number;
  durationSec: number;
}

export interface ActiveWorkout {
  /** Empty for a one-off workout. */
  programId: string;
  dayIndex: number;
  startedAt: string;
  groups: WorkoutGroup[];
  rest: RestState | null;
  /** Where you're training today (weights fitted to its equipment). */
  locationId?: string;
  /** A one-off workout outside any program: you add exercises as you go. */
  freestyle?: boolean;
  /** The one-off workout's name. */
  name?: string;
}

export interface SessionGroup {
  liftId: string;
  liftName: string;
  label: string;
  planned: PlannedGroup;
  sets: LoggedSet[];
}

export interface SessionAdjustment extends Adjustment {
  liftName: string;
  label: string;
}

export interface SessionRecord {
  id: string;
  programId: string;
  programName: string;
  /** Missing for one-off workouts. */
  goal?: Goal;
  date: string;
  startedAt: string;
  block: number;
  week: number;
  isDeload: boolean;
  dayIndex: number;
  dayName: string;
  groups: SessionGroup[];
  adjustments: SessionAdjustment[];
  /** Estimated max per lift before and after this session (program workouts only). */
  e1rmBefore: Record<string, number>;
  e1rmAfter: Record<string, number>;
  /** A one-off workout: logged in history, doesn't change any program. */
  freestyle?: boolean;
}

export interface StartOptions {
  lifts?: Lift[];
  location?: Location;
  /** Per exercise slot: the lift to do instead today, or 'skip' to leave it out. */
  swaps?: Record<string, Lift | 'skip'>;
}

/** Today's plan: the program's next day fitted to your lifts, the location and any swaps. */
export function todaysPlan(program: Program, opts: StartOptions = {}): PlannedGroup[] {
  const plan = adaptPlan(planSession(program), program, opts.lifts ?? [], opts.location);
  const out: PlannedGroup[] = [];
  for (const p of plan) {
    const swap = opts.swaps?.[p.slotId];
    if (swap === 'skip') continue;
    out.push(swap ? planForSwap(p, swap, opts.location) : p);
  }
  return out;
}

/** Start the program's next day: every set pre-filled with the planned weight, reps and RIR. */
export function startWorkout(program: Program, nowIso: string, opts: StartOptions = {}): ActiveWorkout {
  return {
    programId: program.id,
    dayIndex: program.nextDayIndex,
    startedAt: nowIso,
    rest: null,
    ...(opts.location ? { locationId: opts.location.id } : {}),
    groups: todaysPlan(program, opts).map((plan) => ({
      plan,
      sets: Array.from({ length: plan.sets }, () => ({ load: plan.load, reps: plan.reps, rir: plan.rir, done: false })),
    })),
  };
}

/**
 * Change one set. A weight change also carries forward to the later sets in the same
 * group that aren't done yet, since you usually keep the same weight for every set.
 */
export function updateSet(w: ActiveWorkout, groupIndex: number, setIndex: number, patch: Partial<WorkoutSet>): ActiveWorkout {
  return {
    ...w,
    groups: w.groups.map((g, gi) => {
      if (gi !== groupIndex) return g;
      return {
        ...g,
        sets: g.sets.map((s, si) => {
          if (si === setIndex) return { ...s, ...patch, ...(patch.load !== undefined && !s.done ? { edited: true } : {}) };
          if (si > setIndex && !s.done && patch.load !== undefined) return { ...s, load: patch.load };
          return s;
        }),
      };
    }),
  };
}

/**
 * Mark a set done, then adjust the weights still to come from how it went (see engine/autoregulate):
 * the rest of this group, and the first weights of later groups of the same exercise (back-off sets).
 * Weights you set yourself are never changed.
 */
export function completeSet(w: ActiveWorkout, groupIndex: number, setIndex: number, lifts: Lift[], location?: Location): ActiveWorkout {
  const marked = updateSet(w, groupIndex, setIndex, { done: true });
  const g = marked.groups[groupIndex];
  const set = g?.sets[setIndex];
  if (!g || !set) return marked;
  const loading = liftLoading(lifts.find((l) => l.id === g.plan.liftId));
  const adj = nextSetLoad(g.plan, set, setIndex, loading, location);
  return {
    ...marked,
    groups: marked.groups.map((x, i) => {
      if (i === groupIndex) {
        if (!adj) return x;
        const targets = x.sets.filter((s, k) => k > setIndex && !s.done && !s.edited);
        if (targets.length === 0) return x;
        const n = Math.abs(adj.offBy);
        const why = adj.offBy > 0
          ? `Set ${setIndex + 1} was about ${n} rep${n === 1 ? '' : 's'} easier than planned`
          : `Set ${setIndex + 1} was about ${n} rep${n === 1 ? '' : 's'} harder than ${setIndex > 0 ? 'normal fatigue explains' : 'planned'}`;
        return {
          ...x,
          note: `${why}, so the next set${targets.length === 1 ? ' is' : 's are'} ${adj.load} lb.`,
          sets: x.sets.map((s, k) => (k > setIndex && !s.done && !s.edited ? { ...s, load: adj.load } : s)),
        };
      }
      if (i > groupIndex && x.plan.slotId === g.plan.slotId && x.sets.every((s) => !s.done)) {
        const load = laterGroupLoad(x.plan, x.sets[0]?.load ?? 0, set, setIndex, loading, location);
        if (load === null) return x;
        return {
          ...x,
          note: `Weight set from how your ${g.plan.label.toLowerCase()} went today: ${load} lb.`,
          sets: x.sets.map((s) => (s.edited ? s : { ...s, load })),
        };
      }
      return x;
    }),
  };
}

export function countSets(w: ActiveWorkout): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const g of w.groups) for (const s of g.sets) { total += 1; if (s.done) done += 1; }
  return { done, total };
}

/**
 * Finish a workout: run the logged sets through the engine (adjusting future weights),
 * and build the session record. Sets not marked done are treated as skipped.
 * Returns null if nothing was logged or the program has moved on since the workout began.
 */
export function completeWorkout(
  programs: Program[], lifts: Lift[], w: ActiveWorkout, id: string, nowIso: string, location?: Location,
): { program: Program; session: SessionRecord; lifts: Lift[] } | null {
  const program = programs.find((p) => p.id === w.programId);
  if (!program || program.nextDayIndex !== w.dayIndex) return null;
  if (countSets(w).done === 0) return null;

  const nameOf = (liftId: string) => lifts.find((l) => l.id === liftId)?.name ?? 'Deleted lift';
  const doneSets: LoggedSet[][] = w.groups.map((g) =>
    g.sets.filter((s) => s.done).map(({ load, reps, rir }) => ({ load, reps, rir })));
  // Swapped-in exercises are logged in history but don't change the program's own exercise.
  const logged: LoggedGroup[] = [];
  w.groups.forEach((g, i) => {
    if (g.plan.swappedFrom) return;
    logged.push({
      slotId: g.plan.slotId, groupIndex: g.plan.groupIndex, sets: doneSets[i],
      ...(g.plan.keepLoad ? { keepLoad: true } : {}),
    });
  });

  const { program: updated, adjustments } = applySession(program, lifts, logged, location);

  const sessionGroups: SessionGroup[] = w.groups.map((g, i) => ({
    liftId: g.plan.liftId,
    liftName: nameOf(g.plan.liftId),
    label: g.plan.label,
    planned: g.plan,
    sets: doneSets[i],
  }));

  const labelled: SessionAdjustment[] = adjustments.map((a) => {
    const g = w.groups.find((x) => x.plan.slotId === a.slotId && x.plan.groupIndex === a.groupIndex);
    return { ...a, liftName: g ? nameOf(g.plan.liftId) : '?', label: g?.plan.label ?? '' };
  });
  w.groups.forEach((g, i) => {
    if (!g.plan.swappedFrom || doneSets[i].length === 0) return;
    labelled.push({
      slotId: g.plan.slotId, groupIndex: g.plan.groupIndex, outcome: 'hold',
      oldLoad: g.plan.load, newLoad: g.plan.load, newTargetReps: g.plan.reps,
      liftName: nameOf(g.plan.liftId), label: g.plan.label,
      reason: `Swapped in for ${nameOf(g.plan.swappedFrom)} today, so that exercise's plan is unchanged.`,
    });
  });

  // Lifts whose max wasn't known get one from this workout.
  const best: Record<string, number> = {};
  w.groups.forEach((g, i) => {
    for (const s of doneSets[i]) {
      if (s.load > 0 && s.reps > 0) best[g.plan.liftId] = Math.max(best[g.plan.liftId] ?? 0, estimate1RM(s.load, s.reps, s.rir));
    }
  });
  const updatedLifts = lifts.map((l) => {
    if (l.oneRM > 0 || isBodyweight(l) || !best[l.id]) return l;
    return { ...l, oneRM: round5(updated.e1rm[l.id] ?? best[l.id]) };
  });

  const liftIds = [...new Set(w.groups.map((g) => g.plan.liftId))];
  const pick = (src: Record<string, number>) =>
    Object.fromEntries(liftIds.filter((l) => src[l] !== undefined).map((l) => [l, src[l]]));

  return {
    program: updated,
    lifts: updatedLifts,
    session: {
      id,
      programId: program.id,
      programName: program.name,
      goal: program.goal,
      date: nowIso,
      startedAt: w.startedAt,
      block: program.block,
      week: program.week,
      isDeload: program.isDeloadWeek,
      dayIndex: w.dayIndex,
      dayName: program.days[w.dayIndex]?.name ?? '',
      groups: sessionGroups,
      adjustments: labelled,
      e1rmBefore: pick(program.e1rm),
      e1rmAfter: pick(updated.e1rm),
    },
  };
}
